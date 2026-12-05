import React, { useState } from 'react';
import { ArrowRight, Cloud, Layers } from 'lucide-react';
import { formatShortName } from '../utils/samplingConfig';

interface EntryNameGateProps {
  initialName: string;
  isGoogleSigningIn: boolean;
  googleError: string | null;
  onEnterLocal: (name: string) => void;
  onEnterWithGoogle: (name: string) => Promise<void>;
}

export function EntryNameGate({
  initialName,
  isGoogleSigningIn,
  googleError,
  onEnterLocal,
  onEnterWithGoogle,
}: EntryNameGateProps) {
  const [nameInput, setNameInput] = useState(initialName);
  const [validationError, setValidationError] = useState<string | null>(null);

  const validateName = (): string | null => {
    const trimmed = nameInput.trim();
    if (trimmed.length < 2) {
      setValidationError('Please enter your name (at least 2 characters) to continue.');
      return null;
    }
    setValidationError(null);
    return trimmed;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const valid = validateName();
    if (!valid) return;
    onEnterLocal(valid);
  };

  const handleGoogleClick = async () => {
    const valid = validateName();
    if (!valid) return;
    await onEnterWithGoogle(valid);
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
              name so teammates see who updated each stage.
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
                Updates will appear as <span className="font-medium text-[#111827]">{previewShortName}</span>
              </p>
            )}
            {validationError && (
              <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                {validationError}
              </p>
            )}
          </div>

          <div className="space-y-2.5 pt-1">
            <button
              type="submit"
              className="w-full min-h-[44px] px-4 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162C48] rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <span>Enter Workspace</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleGoogleClick}
              disabled={isGoogleSigningIn}
              className="w-full min-h-[44px] px-4 py-2.5 text-sm font-medium text-[#111827] bg-[#F8F9FA] hover:bg-[#F3F4F6] border border-[#E5E7EB] rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-60"
            >
              <Cloud className="w-4 h-4 text-[#1E3A5F]" aria-hidden="true" />
              <span>
                {isGoogleSigningIn ? 'Connecting Google Sync...' : 'Sign in with Google for Cloud Sync'}
              </span>
            </button>
          </div>
        </form>

        {googleError && (
          <p role="alert" className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
            {googleError}
          </p>
        )}

        <div className="pt-4 border-t border-[#F3F4F6] text-xs text-[#52525B] flex items-center justify-between gap-4">
          <span>Levi&apos;s · Orbico · Liverpool</span>
          <span className="font-mono tabular-nums">Live Team Attribution</span>
        </div>
      </div>
    </div>
  );
}
