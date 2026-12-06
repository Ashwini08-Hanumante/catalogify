import { useEffect, useRef, useState } from 'react';
import {
  ImagePlus,
  Loader2,
  Sparkles,
  Check,
  X,
  RefreshCw,
} from 'lucide-react';
import {
  readFileAsDataUrl,
  removeImageBackground,
  uploadImageToCloudinary,
  validateImageFile,
} from '../lib/cloudinary';

export default function ProductForm({
  initialProduct = null,
  existingCategories = [],
  removeBgEnabled = false,
  onSave,
  onCancel,
}) {
  const isEditing = Boolean(initialProduct?.id);
  const fileInputRef = useRef(null);

  const [name, setName] = useState(initialProduct?.name || '');
  const [price, setPrice] = useState(
    initialProduct?.price !== undefined && initialProduct?.price !== null
      ? String(initialProduct.price)
      : ''
  );
  const [description, setDescription] = useState(initialProduct?.description || '');
  const [category, setCategory] = useState(initialProduct?.category || '');
  const [available, setAvailable] = useState(
    initialProduct ? initialProduct.available !== false : true
  );

  const [selectedFile, setSelectedFile] = useState(null);
  const [processedDataUrl, setProcessedDataUrl] = useState('');
  const [previewUrl, setPreviewUrl] = useState(initialProduct?.imageUrl || '');
  const [existingPublicId] = useState(initialProduct?.imagePublicId || '');

  const [removingBg, setRemovingBg] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusLabel, setStatusLabel] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setName(initialProduct?.name || '');
    setPrice(
      initialProduct?.price !== undefined && initialProduct?.price !== null
        ? String(initialProduct.price)
        : ''
    );
    setDescription(initialProduct?.description || '');
    setCategory(initialProduct?.category || '');
    setAvailable(initialProduct ? initialProduct.available !== false : true);
    setSelectedFile(null);
    setProcessedDataUrl('');
    setPreviewUrl(initialProduct?.imageUrl || '');
    setError('');
  }, [initialProduct]);

  async function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const validationError = validateImageFile(file);
    if (validationError) {
      setError(validationError);
      event.target.value = '';
      return;
    }

    setError('');
    setSelectedFile(file);
    setProcessedDataUrl('');
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setPreviewUrl(dataUrl);
    } catch (err) {
      setError(err.message || 'Could not preview the selected photo.');
    }
  }

  async function handleRemoveBackground() {
    if (!previewUrl) return;
    setError('');
    setRemovingBg(true);
    try {
      let sourceDataUrl = processedDataUrl || previewUrl;
      if (!sourceDataUrl.startsWith('data:')) {
        if (!selectedFile) {
          setError('Please select a new photo from your gallery to remove its background.');
          setRemovingBg(false);
          return;
        }
        sourceDataUrl = await readFileAsDataUrl(selectedFile);
      }

      const cleanedDataUrl = await removeImageBackground(sourceDataUrl);
      setProcessedDataUrl(cleanedDataUrl);
      setPreviewUrl(cleanedDataUrl);
    } catch (err) {
      setError(err.message || 'Background removal failed. You can still save the original photo.');
    } finally {
      setRemovingBg(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter the product name.');
      return;
    }

    const numericPrice = Number(price);
    if (price === '' || !Number.isFinite(numericPrice) || numericPrice < 0) {
      setError('Please enter a valid product price (₹).');
      return;
    }

    if (!previewUrl && !selectedFile) {
      setError('Please upload a product photo from your tablet or phone.');
      return;
    }

    setSaving(true);
    try {
      let finalImageUrl = initialProduct?.imageUrl || '';
      let finalPublicId = existingPublicId;

      if (processedDataUrl || selectedFile) {
        setStatusLabel('Uploading photo...');
        const uploaded = await uploadImageToCloudinary(processedDataUrl || selectedFile);
        finalImageUrl = uploaded.imageUrl;
        finalPublicId = uploaded.imagePublicId;
      }

      setStatusLabel(isEditing ? 'Saving changes...' : 'Saving product...');
      await onSave({
        ...(isEditing ? { id: initialProduct.id } : {}),
        name: trimmedName,
        price: numericPrice,
        description: description.trim(),
        category: category.trim(),
        available,
        imageUrl: finalImageUrl,
        imagePublicId: finalPublicId,
      });
    } catch (err) {
      setError(err.message || 'Could not save product. Please try again.');
    } finally {
      setSaving(false);
      setStatusLabel('');
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8"
    >
      <div className="mb-6 flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            {isEditing ? 'Edit Product' : 'Add New Product'}
          </h2>
          <p className="mt-1 text-base text-slate-600">
            {isEditing
              ? 'Update the photo, name, price, or availability.'
              : 'Choose a photo from your tablet gallery and enter the price.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          aria-label="Cancel"
          className="rounded-xl p-2.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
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

      <div className="space-y-6">
        {/* 1. Upload Product Image */}
        <div>
          <label className="mb-2 block text-base font-semibold text-slate-900">
            1. Product Photo <span className="text-red-600">*</span>
          </label>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
            onChange={handleFileChange}
            className="hidden"
            id="product-image-input"
          />

          {previewUrl ? (
            <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-4">
              <div className="flex h-64 w-full items-center justify-center overflow-hidden rounded-xl bg-white p-3">
                <img
                  src={previewUrl}
                  alt="Selected product preview"
                  className="h-full w-full object-contain"
                />
              </div>

              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={saving || removingBg}
                  className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-base font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
                >
                  <RefreshCw className="h-5 w-5" />
                  {isEditing ? 'Replace Photo' : 'Choose Different Photo'}
                </button>

                {removeBgEnabled && selectedFile && !processedDataUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveBackground}
                    disabled={saving || removingBg}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-base font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
                  >
                    {removingBg ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" />
                        Cleaning Photo...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-5 w-5" />
                        Remove Background
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center transition hover:border-blue-500 hover:bg-blue-50/50"
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-100 text-blue-700">
                <ImagePlus className="h-8 w-8" />
              </div>
              <div>
                <p className="text-lg font-semibold text-slate-900">
                  Tap here to upload photo
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Select from tablet gallery (JPG, JPEG, PNG, WebP)
                </p>
              </div>
            </button>
          )}
        </div>

        {/* 2. Product Name */}
        <div>
          <label
            htmlFor="product-name"
            className="mb-2 block text-base font-semibold text-slate-900"
          >
            2. Product Name <span className="text-red-600">*</span>
          </label>
          <input
            id="product-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Stainless Steel Tea Kettle"
            maxLength={150}
            required
            className="min-h-13 w-full rounded-xl border border-slate-300 px-4 py-3 text-lg text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none"
          />
        </div>

        {/* 3. Product Price */}
        <div>
          <label
            htmlFor="product-price"
            className="mb-2 block text-base font-semibold text-slate-900"
          >
            3. Product Price (₹) <span className="text-red-600">*</span>
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-xl font-bold text-slate-600">
              ₹
            </span>
            <input
              id="product-price"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="e.g., 499"
              required
              className="min-h-13 w-full rounded-xl border border-slate-300 py-3 pr-4 pl-10 text-lg font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none"
            />
          </div>
        </div>

        {/* 4. Category (Optional) */}
        <div>
          <label
            htmlFor="product-category"
            className="mb-2 block text-base font-semibold text-slate-900"
          >
            4. Category <span className="text-sm font-normal text-slate-500">(Optional)</span>
          </label>
          <input
            id="product-category"
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="e.g., Kitchen, Electronics, Gift Items"
            maxLength={60}
            className="min-h-13 w-full rounded-xl border border-slate-300 px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none"
          />
          {existingCategories.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {existingCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                    category === cat
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 5. Product Description (Optional) */}
        <div>
          <label
            htmlFor="product-description"
            className="mb-2 block text-base font-semibold text-slate-900"
          >
            5. Product Description{' '}
            <span className="text-sm font-normal text-slate-500">(Optional)</span>
          </label>
          <textarea
            id="product-description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Size, color, material, or warranty details..."
            maxLength={1000}
            className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none"
          />
        </div>

        {/* Availability Toggle */}
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5">
          <div>
            <p className="text-base font-semibold text-slate-900">
              Show in Public Catalog
            </p>
            <p className="text-sm text-slate-600">
              Turn off if this item is temporarily out of stock.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={available}
            onClick={() => setAvailable((prev) => !prev)}
            className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors ${
              available ? 'bg-emerald-600' : 'bg-slate-300'
            }`}
          >
            <span
              className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform ${
                available ? 'translate-x-7' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* 6. Save Product Button */}
        <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="min-h-14 flex-1 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-lg font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || removingBg}
            className="inline-flex min-h-14 flex-2 items-center justify-center gap-2 rounded-xl bg-blue-600 px-8 py-3.5 text-lg font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
          >
            {saving ? (
              <>
                <Loader2 className="h-6 w-6 animate-spin" />
                {statusLabel || 'Saving...'}
              </>
            ) : (
              <>
                <Check className="h-6 w-6" />
                Save Product
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
