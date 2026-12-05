import React, { useState } from 'react';
import { ArrowRight, Cloud, Layers } from 'lucide-react';
import { formatShortName } from '../utils/samplingConfig';

interface EntryNameGateProps {
  initialName: string;
  onEnterWorkspace: (name: string) => void;
}

export function EntryNameGate({ initialName, onEnterWorkspace }: EntryNameGateProps) {
  const [nameInput, setNameInput] = useState(initialName);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (trimmed.length < 2) {
      setValidationError('Please enter your name (at least 2 characters) to continue.');
      return;
    }
    setValidationError(null);
    onEnterWorkspace(trimmed);
  };

  const previewShortName = nameInput.trim().length >= 2 ? formatShortName(nameInput) : '';

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-3">
          <div className="w-10 h-10 rounded-xl bg-[#1E3A5F] text-white flex items-center justify-center">
            <Layers className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-tight text-[#111827]">
              Atelier Track
            </h1>
            <p className="text-sm text-[#52525B] leading-relaxed">
              Daily garment sampling tracker for Levi&apos;s, Orbico, and Liverpool. Enter your
              name to connect to the live shared workspace.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="entry-member-name" className="block text-sm font-medium text-[#111827]">
              Your Name
            </label>
            <input
              id="entry-member-name"
              type="text"
              autoFocus
              autoComplete="name"
              placeholder="e.g. Ratul, Sadia, Karim"
              value={nameInput}
              onChange={(e) => {
                setNameInput(e.target.value);
                if (validationError) setValidationError(null);
              }}
              maxLength={60}
              className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-lg text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1E3A5F] transition-colors"
            />
            {previewShortName && (
              <p className="text-xs text-[#52525B]">
                Your updates will display as{' '}
                <span className="font-medium text-[#111827]">{previewShortName}</span>
              </p>
            )}
            {validationError && (
              <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                {validationError}
              </p>
            )}
          </div>

          <button
            type="submit"
            className="w-full min-h-[44px] px-4 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162C48] rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <span>Enter Live Workspace</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>

        <div className="pt-4 border-t border-[#F3F4F6] text-xs text-[#52525B] flex items-center justify-between gap-4">
          <span>Levi&apos;s · Orbico · Liverpool</span>
          <span className="inline-flex items-center gap-1.5 font-medium text-[#15803D]">
            <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Firebase Live Sync</span>
          </span>
        </div>
      </div>
    </div>
  );
}
