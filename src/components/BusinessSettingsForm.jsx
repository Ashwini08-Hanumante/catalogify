import { useRef, useState } from 'react';
import { Check, ImagePlus, Loader2, Trash2, X } from 'lucide-react';
import { readFileAsDataUrl, uploadImageToCloudinary, validateImageFile } from '../lib/cloudinary';

export default function BusinessSettingsForm({ initialSettings, onSave, onCancel }) {
  const logoInputRef = useRef(null);

  const [businessName, setBusinessName] = useState(
    initialSettings?.businessName || 'Our Product Catalog'
  );
  const [tagline, setTagline] = useState(initialSettings?.tagline || '');
  const [whatsappNumber, setWhatsappNumber] = useState(initialSettings?.whatsappNumber || '');
  const [phoneNumber, setPhoneNumber] = useState(initialSettings?.phoneNumber || '');
  const [logoUrl, setLogoUrl] = useState(initialSettings?.logoUrl || '');
  const [logoPublicId, setLogoPublicId] = useState(initialSettings?.logoPublicId || '');
  const [selectedLogoFile, setSelectedLogoFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleLogoSelect(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const err = validateImageFile(file);
    if (err) {
      setError(err);
      return;
    }
    setError('');
    setSelectedLogoFile(file);
    const dataUrl = await readFileAsDataUrl(file);
    setLogoUrl(dataUrl);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    const trimmedName = businessName.trim();
    if (!trimmedName) {
      setError('Please enter your business name.');
      return;
    }

    setSaving(true);
    try {
      let finalLogoUrl = logoUrl;
      let finalLogoPublicId = logoPublicId;

      if (selectedLogoFile) {
        const uploaded = await uploadImageToCloudinary(selectedLogoFile);
        finalLogoUrl = uploaded.imageUrl;
        finalLogoPublicId = uploaded.imagePublicId;
      }

      await onSave({
        businessName: trimmedName,
        tagline: tagline.trim(),
        whatsappNumber: whatsappNumber.trim(),
        phoneNumber: phoneNumber.trim(),
        logoUrl: finalLogoUrl,
        logoPublicId: finalLogoPublicId,
      });
    } catch (err) {
      setError(err.message || 'Could not save business details.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8"
    >
      <div className="mb-6 flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Business Details</h2>
          <p className="mt-1 text-base text-slate-600">
            Shown at the top of your public customer catalog.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          aria-label="Close business details"
          className="rounded-xl p-2.5 text-slate-500 hover:bg-slate-100"
        >
          <X className="h-6 w-6" />
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-base font-medium text-red-800"
        >
          {error}
        </div>
      )}

      <div className="space-y-5">
        <div>
          <label htmlFor="business-name" className="mb-2 block text-base font-semibold text-slate-900">
            Business Name <span className="text-red-600">*</span>
          </label>
          <input
            id="business-name"
            type="text"
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            placeholder="e.g., Sharma Traders"
            maxLength={100}
            required
            className="min-h-13 w-full rounded-xl border border-slate-300 px-4 py-3 text-lg text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="business-tagline" className="mb-2 block text-base font-semibold text-slate-900">
            Short Tagline <span className="text-sm font-normal text-slate-500">(Optional)</span>
          </label>
          <input
            id="business-tagline"
            type="text"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="e.g., Wholesale & Retail Kitchenware"
            maxLength={160}
            className="min-h-13 w-full rounded-xl border border-slate-300 px-4 py-3 text-base text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="whatsapp-number" className="mb-2 block text-base font-semibold text-slate-900">
              WhatsApp Number
            </label>
            <input
              id="whatsapp-number"
              type="tel"
              inputMode="tel"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="e.g., 9876543210"
              className="min-h-13 w-full rounded-xl border border-slate-300 px-4 py-3 text-base text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              Used for the customer WhatsApp button.
            </p>
          </div>

          <div>
            <label htmlFor="phone-number" className="mb-2 block text-base font-semibold text-slate-900">
              Call Phone Number
            </label>
            <input
              id="phone-number"
              type="tel"
              inputMode="tel"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="e.g., 9876543210"
              className="min-h-13 w-full rounded-xl border border-slate-300 px-4 py-3 text-base text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              Used for the customer Direct Call button.
            </p>
          </div>
        </div>

        <div>
          <label className="mb-2 block text-base font-semibold text-slate-900">
            Business Logo <span className="text-sm font-normal text-slate-500">(Optional)</span>
          </label>
          <input
            ref={logoInputRef}
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
            onChange={handleLogoSelect}
            className="hidden"
          />

          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt="Business logo"
                className="h-16 w-16 rounded-xl border border-slate-200 bg-white object-contain p-1"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white text-slate-400">
                <ImagePlus className="h-6 w-6" />
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"
              >
                {logoUrl ? 'Change Logo' : 'Upload Logo'}
              </button>
              {logoUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setLogoUrl('');
                    setLogoPublicId('');
                    setSelectedLogoFile(null);
                  }}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="min-h-13 flex-1 rounded-xl border border-slate-300 bg-white px-6 py-3 text-base font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-13 flex-2 items-center justify-center gap-2 rounded-xl bg-blue-600 px-8 py-3 text-lg font-bold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {saving ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Check className="h-5 w-5" />
                Save Business Details
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
