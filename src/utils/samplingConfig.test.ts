import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeGllSummary,
  formatShortName,
  getStagesForCategory,
} from './samplingConfig';
import {
  detectBrand,
  detectCategory,
  extractFabricCode,
  parseRequisitionMatrix,
} from './excelParser';
import type { SampleItem } from '../types/sampling';

function makeSample(partial: Partial<SampleItem>): SampleItem {
  return {
    id: partial.id ?? 'sample-1',
    workspaceId: 'dekko-sampling-team',
    brand: partial.brand ?? 'levis',
    category: partial.category ?? 'gll_lf_ms',
    sampleType: partial.sampleType ?? 'GLL Sample',
    pc5: partial.pc5 ?? '0084U',
    pc9: partial.pc9 ?? '0084U-0016',
    color: partial.color ?? 'Cloud Dancer',
    fabricCode: partial.fabricCode ?? 'FA160532',
    fabricDetails: partial.fabricDetails ?? 'FA160532 LINEN',
    gender: "Women's",
    size: 'As per TP',
    qty: 3,
    merchandiser: 'Ratul',
    deadline: '2026-12-15',
    remarks: '',
    awb: '',
    sortOrder: 0,
    stages: partial.stages ?? {},
    createdByUid: 'u1',
    createdByName: 'Ratul',
    lastUpdatedBy: 'Ratul',
    lastUpdatedAction: 'Created',
    createdAt: '2026-12-05T08:00:00Z',
    updatedAt: '2026-12-05T08:00:00Z',
  };
}

test('getStagesForCategory returns 15 stages for Levis Proto & GLL and 13 for others', () => {
  const levisProto = getStagesForCategory('levis', 'proto');
  const levisGll = getStagesForCategory('levis', 'gll_lf_ms');
  const levisGen = getStagesForCategory('levis', 'general');
  const orbicoProto = getStagesForCategory('orbico', 'proto');
  const liverpoolCs = getStagesForCategory('liverpool', 'cs_sms');

  assert.equal(levisProto.length, 15);
  assert.equal(levisGll.length, 15);
  assert.ok(levisProto.some((s) => s.key === 'fitReviewStatus'));
  assert.ok(levisGll.some((s) => s.key === 'finishReviewStatus'));

  assert.equal(levisGen.length, 13);
  assert.equal(orbicoProto.length, 13);
  assert.equal(liverpoolCs.length, 13);
  assert.ok(!levisGen.some((s) => s.key === 'fitReviewStatus'));
  assert.ok(!orbicoProto.some((s) => s.key === 'finishReviewStatus'));
});

test('computeGllSummary matches factory math for Cutting Pending, In Sewing, and Sewing Pending', () => {
  const samples: SampleItem[] = [
    // 1: Fabric + Shrinkage only -> Cutting Pending
    makeSample({
      id: 'g1',
      stages: {
        fabricInHouse: { done: true, date: '2026-12-01' },
        shrinkageDone: { done: true, date: '2026-12-02' },
      },
    }),
    // 2: Cut done, Sewing Input NOT done -> Sewing Pending
    makeSample({
      id: 'g2',
      stages: {
        fabricInHouse: { done: true, date: '2026-12-01' },
        shrinkageDone: { done: true, date: '2026-12-02' },
        cuttingStatus: { done: true, date: '2026-12-03' },
      },
    }),
    // 3: Sewing Input done, Sewing Output NOT done -> In Sewing
    makeSample({
      id: 'g3',
      stages: {
        fabricInHouse: { done: true, date: '2026-12-01' },
        shrinkageDone: { done: true, date: '2026-12-02' },
        cuttingStatus: { done: true, date: '2026-12-03' },
        sewingInput: { done: true, date: '2026-12-04' },
      },
    }),
    // 4: Completed up to Ready to Send
    makeSample({
      id: 'g4',
      stages: {
        fabricInHouse: { done: true, date: '2026-12-01' },
        shrinkageDone: { done: true, date: '2026-12-02' },
        cuttingStatus: { done: true, date: '2026-12-03' },
        sewingInput: { done: true, date: '2026-12-04' },
        sewingOutput: { done: true, date: '2026-12-04' },
        washReceived: { done: true, date: '2026-12-05' },
        inFinishing: { done: true, date: '2026-12-05' },
        readyForReview: { done: true, date: '2026-12-05' },
        fitReviewStatus: { done: true, date: '2026-12-05' },
        finishReviewStatus: { done: true, date: '2026-12-05' },
        readyToSend: { done: true, date: '2026-12-05' },
      },
    }),
    // 5: Non-GLL Levi's sample must be excluded
    makeSample({
      id: 'gen1',
      category: 'general',
      stages: { fabricInHouse: { done: true, date: '2026-12-01' } },
    }),
  ];

  const summary = computeGllSummary(samples);
  assert.equal(summary.totalPc9, 4);
  assert.equal(summary.fabricInhouse, 4);
  assert.equal(summary.shrinkageDone, 4);
  assert.equal(summary.cuttingComplete, 3);
  assert.equal(summary.cuttingPending, 1);
  assert.equal(summary.sewingComplete, 1);
  assert.equal(summary.inSewing, 1);
  assert.equal(summary.sewingPending, 1);
  assert.equal(summary.washReceive, 1);
  assert.equal(summary.inFinishing, 1);
  assert.equal(summary.readyForReview, 1);
  assert.equal(summary.fitReview, 1);
  assert.equal(summary.sentForFinishReview, 1);
  assert.equal(summary.readyToSent, 1);
});

test('parseRequisitionMatrix parses real H127 Levi requisition structure and extracts FA codes', () => {
  const matrix = [
    ['DEKKO ISHO GROUP', '', '', '', '', '', '', '', '', ''],
    ['Sample Requisition', '', '', '', '', '', '', '', '', ''],
    ['Buyer: ', "Levi's", '', '', '', '', '', 'DGL', 'Date:', '14-Jun-26'],
    ['Merchandiser:', 'Ratul', '', '', '', '', '', '', 'REF:', ''],
    ['PC5', 'PC9', 'Gender ', 'Color', 'Fabric ', 'Sample Type', 'Size', 'Sample Copy', ' Delivery Date', 'Remarks'],
    [
      '0084U',
      '0084U-0016',
      "Women's ",
      'DA0GMB Sandra Stripe CLOUD DANCER',
      'FA160532 Y/D PLAINWEAVE LINEN 4.1OZ',
      'Test Sample',
      'As per TP',
      '3',
      '',
      '',
    ],
    [
      '0084V',
      '0084V-0033',
      "Women's ",
      'C00987 BRIGHT WHITE',
      'FA160530 P/D PLAINWEAVE 4.1OZ',
      'GLL Sample',
      'As per TP',
      '5',
      '2026-12-20',
      'Urgent',
    ],
    ['', '', '', '', '', 'Total ', '', '8', '', ''],
    ['Item Description', 'CODE', '', '', '', 'Supplier', '', '', '', ''],
    ['Fabric', 'Actual', '', '', '', '', '', '', '', ''],
  ];

  const result = parseRequisitionMatrix(matrix, 'H127_Sealer_Sample_Requisition.csv');
  assert.equal(result.detectedBrand, 'levis');
  assert.equal(result.detectedMerchandiser, 'Ratul');
  assert.equal(result.rows.length, 2);
  assert.equal(result.rows[0].pc9, '0084U-0016');
  assert.equal(result.rows[0].fabricCode, 'FA160532');
  assert.equal(result.rows[0].category, 'general');
  assert.equal(result.rows[0].qty, 3);
  assert.equal(result.rows[1].category, 'gll_lf_ms');
  assert.equal(result.rows[1].deadline, '2026-12-20');
});

test('brand, category, fabric extraction, and short name formatting', () => {
  assert.equal(detectBrand('Orbico Europe'), 'orbico');
  assert.equal(detectBrand('Liverpool Los Angeles'), 'liverpool');
  assert.equal(detectCategory('orbico', 'SMS Salesman Sample'), 'cs_sms');
  assert.equal(detectCategory('liverpool', 'First Proto'), 'proto');
  assert.equal(detectCategory('levis', 'On-Site Proto'), 'proto');
  assert.equal(detectCategory('levis', 'FDU Sample'), 'general');
  assert.equal(extractFabricCode('FA160532 Y/D PLAINWEAVE').fabricCode, 'FA160532');
  assert.equal(formatShortName('Rahatul Hasan'), 'Rahatul H.');
  assert.equal(formatShortName('Ratul'), 'Ratul');
});
