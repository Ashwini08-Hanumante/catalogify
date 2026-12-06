import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Plus,
  ExternalLink,
  Share2,
  Copy,
  Check,
  Pencil,
  Trash2,
  Package,
  Search,
  Lock,
  KeyRound,
  Store,
  EyeOff,
  Eye,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import {
  checkAdminSession,
  checkRemoveBgStatus,
  createProduct,
  deleteProduct,
  fetchProducts,
  fetchStoreSettings,
  lockAdminSession,
  unlockAdminSession,
  updateProduct,
  updateStoreSettings,
} from '../lib/api';
import {
  buildCatalogWhatsAppShareUrl,
  formatPrice,
  getPermanentCatalogUrl,
} from '../lib/format';
import ProductImage from '../components/ProductImage';
import ProductForm from '../components/ProductForm';
import BusinessSettingsForm from '../components/BusinessSettingsForm';
import ConfirmModal from '../components/ConfirmModal';
import Toast from '../components/Toast';

export default function AdminPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [authState, setAuthState] = useState({
    loading: true,
    configured: true,
    authenticated: false,
  });
  const [accessKeyInput, setAccessKeyInput] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [authError, setAuthError] = useState('');

  const [products, setProducts] = useState([]);
  const [settings, setSettings] = useState({
    businessName: 'Our Product Catalog',
    tagline: '',
    logoUrl: '',
    whatsappNumber: '',
    phoneNumber: '',
  });
  const [removeBgEnabled, setRemoveBgEnabled] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');

  // Views: 'dashboard' | 'add' | 'edit' | 'settings'
  const [view, setView] = useState('dashboard');
  const [editingProduct, setEditingProduct] = useState(null);
  const [productToDelete, setProductToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadAdminData = useCallback(async () => {
    setLoadingData(true);
    setDataError('');
    try {
      const [items, storeSettings, bgStatus] = await Promise.all([
        fetchProducts({ includeUnavailable: true }),
        fetchStoreSettings(),
        checkRemoveBgStatus(),
      ]);
      setProducts(items);
      if (storeSettings) setSettings(storeSettings);
      setRemoveBgEnabled(Boolean(bgStatus?.enabled));
    } catch (err) {
      setDataError(err.message || 'Could not load products.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function initAuth() {
      const urlKey = searchParams.get('key');
      if (urlKey) {
        try {
          await unlockAdminSession(urlKey);
          if (!active) return;
          // Remove secret key from visible URL bar immediately after setting HttpOnly cookie
          setSearchParams({}, { replace: true });
          setAuthState({ loading: false, configured: true, authenticated: true });
          return;
        } catch (err) {
          if (!active) return;
          setAuthError(err.message || 'Invalid private admin link.');
        }
      }

      try {
        const status = await checkAdminSession();
        if (!active) return;
        setAuthState({
          loading: false,
          configured: Boolean(status.configured),
          authenticated: Boolean(status.authenticated),
        });
      } catch {
        if (!active) return;
        setAuthState({ loading: false, configured: false, authenticated: false });
      }
    }

    initAuth();
    return () => {
      active = false;
    };
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (authState.authenticated) {
      loadAdminData();
    }
  }, [authState.authenticated, loadAdminData]);

  async function handleUnlockSubmit(event) {
    event.preventDefault();
    if (!accessKeyInput.trim()) {
      setAuthError('Please enter your private admin access key.');
      return;
    }
    setUnlocking(true);
    setAuthError('');
    try {
      await unlockAdminSession(accessKeyInput.trim());
      setAccessKeyInput('');
      setAuthState({ loading: false, configured: true, authenticated: true });
      showToast('Tablet unlocked! You will stay signed in automatically.');
    } catch (err) {
      setAuthError(err.message || 'Incorrect access key.');
    } finally {
      setUnlocking(false);
    }
  }

  async function handleLockDevice() {
    try {
      await lockAdminSession();
      setAuthState((prev) => ({ ...prev, authenticated: false }));
      showToast('Admin locked on this device.');
    } catch (err) {
      showToast(err.message || 'Could not lock device.', 'error');
    }
  }

  async function handleSaveProduct(payload) {
    if (payload.id) {
      const res = await updateProduct(payload);
      setProducts((prev) => prev.map((p) => (p.id === payload.id ? res.product : p)));
      showToast(`Updated "${res.product.name}"`);
    } else {
      const res = await createProduct(payload);
      setProducts((prev) => [res.product, ...prev]);
      showToast(`Added "${res.product.name}" to your catalog!`);
    }
    setEditingProduct(null);
    setView('dashboard');
  }

  async function handleToggleAvailability(product) {
    try {
      const nextAvailable = product.available === false;
      const res = await updateProduct({
        id: product.id,
        available: nextAvailable,
      });
      setProducts((prev) => prev.map((p) => (p.id === product.id ? res.product : p)));
      showToast(
        nextAvailable
          ? `"${product.name}" is now visible in the catalog.`
          : `"${product.name}" marked as unavailable.`
      );
    } catch (err) {
      showToast(err.message || 'Could not update availability.', 'error');
    }
  }

  async function handleConfirmDelete() {
    if (!productToDelete) return;
    setDeleting(true);
    try {
      await deleteProduct(productToDelete.id);
      setProducts((prev) => prev.filter((p) => p.id !== productToDelete.id));
      showToast(`Deleted "${productToDelete.name}"`);
      setProductToDelete(null);
    } catch (err) {
      showToast(err.message || 'Could not delete product.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  async function handleSaveSettings(payload) {
    const res = await updateStoreSettings(payload);
    setSettings(res.settings);
    showToast('Business details saved!');
    setView('dashboard');
  }

  const catalogUrl = getPermanentCatalogUrl();
  const whatsappShareUrl = buildCatalogWhatsAppShareUrl({
    businessName: settings.businessName,
    catalogUrl,
  });

  async function handleCopyCatalogLink() {
    try {
      await navigator.clipboard.writeText(catalogUrl);
      setCopiedLink(true);
      showToast('Catalog link copied! You can paste it in WhatsApp.');
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      showToast(`Copy this link: ${catalogUrl}`, 'error');
    }
  }

  const existingCategories = useMemo(() => {
    const set = new Set();
    for (const p of products) {
      if (p.category && p.category.trim()) {
        set.add(p.category.trim());
      }
    }
    return Array.from(set).sort();
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q)
    );
  }, [products, searchTerm]);

  const availableCount = useMemo(
    () => products.filter((p) => p.available !== false).length,
    [products]
  );

  // Loading state
  if (authState.loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-slate-600">
        <Loader2 className="h-10 w-10 animate-spin text-blue-600" />
        <p className="mt-3 text-lg font-medium">Opening Admin Panel...</p>
      </div>
    );
  }

  // Server not configured yet
  if (!authState.configured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="w-full max-w-lg rounded-2xl border border-amber-200 bg-white p-7 shadow-sm">
          <div className="flex items-center gap-3 text-amber-700">
            <ShieldAlert className="h-8 w-8 shrink-0" />
            <h1 className="text-2xl font-bold text-slate-900">Server Setup Needed</h1>
          </div>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            To keep your product database private, please add{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-sm font-semibold">
              ADMIN_ACCESS_KEY
            </code>{' '}
            (along with your Firebase and Cloudinary keys) in your environment variables.
          </p>
          <div className="mt-6">
            <Link
              to="/catalog"
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-base font-semibold text-white hover:bg-slate-800"
            >
              View Public Catalog
              <ExternalLink className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Private Admin Unlock Screen (one-time per device/tablet)
  if (!authState.authenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <KeyRound className="h-8 w-8" />
          </div>
          <h1 className="mt-4 text-center text-2xl font-bold text-slate-900">
            Private Admin Access
          </h1>
          <p className="mt-2 text-center text-base text-slate-600">
            Enter your private admin key once to unlock this tablet, or open your saved
            private admin link.
          </p>

          {authError && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
            >
              {authError}
            </div>
          )}

          <form onSubmit={handleUnlockSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-key-input"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                Private Admin Key
              </label>
              <input
                id="admin-key-input"
                type="password"
                value={accessKeyInput}
                onChange={(e) => setAccessKeyInput(e.target.value)}
                placeholder="Enter your private key"
                autoComplete="current-password"
                className="min-h-13 w-full rounded-xl border border-slate-300 px-4 py-3 text-lg focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={unlocking}
              className="inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-lg font-bold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {unlocking ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Unlocking...
                </>
              ) : (
                'Unlock Admin Panel'
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-4 text-center">
            <Link
              to="/catalog"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
            >
              Go to Public Customer Catalog
              <ExternalLink className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white">
              <Store className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
                Catalogify Admin
              </h1>
              <p className="text-sm text-slate-500">{settings.businessName}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setView('settings')}
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 sm:text-base"
            >
              Business Info
            </button>

            <Link
              to="/catalog"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 sm:text-base"
            >
              View My Catalog
              <ExternalLink className="h-4 w-4" />
            </Link>

            <button
              type="button"
              onClick={handleLockDevice}
              title="Lock Admin on this device"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              <Lock className="h-4 w-4" />
              <span className="hidden sm:inline">Lock</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        {view === 'add' && (
          <ProductForm
            existingCategories={existingCategories}
            removeBgEnabled={removeBgEnabled}
            onSave={handleSaveProduct}
            onCancel={() => setView('dashboard')}
          />
        )}

        {view === 'edit' && editingProduct && (
          <ProductForm
            initialProduct={editingProduct}
            existingCategories={existingCategories}
            removeBgEnabled={removeBgEnabled}
            onSave={handleSaveProduct}
            onCancel={() => {
              setEditingProduct(null);
              setView('dashboard');
            }}
          />
        )}

        {view === 'settings' && (
          <BusinessSettingsForm
            initialSettings={settings}
            onSave={handleSaveSettings}
            onCancel={() => setView('dashboard')}
          />
        )}

        {view === 'dashboard' && (
          <div className="space-y-6">
            {/* Simple Action & Summary Row */}
            <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* Total Products Card */}
              <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                    Total Products
                  </p>
                  <p className="mt-1 text-4xl font-bold text-slate-900">{products.length}</p>
                  <p className="mt-1 text-sm text-slate-600">
                    {availableCount} visible to customers
                  </p>
                </div>
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                  <Package className="h-7 w-7" />
                </div>
              </div>

              {/* Add New Product CTA */}
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setView('add');
                }}
                className="flex min-h-24 items-center justify-center gap-3 rounded-2xl bg-blue-600 p-5 text-left text-white shadow-sm transition hover:bg-blue-700"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/20">
                  <Plus className="h-7 w-7" />
                </div>
                <div>
                  <p className="text-xl font-bold">Add New Product</p>
                  <p className="text-sm text-blue-100">Upload photo &amp; enter price</p>
                </div>
              </button>

              {/* Permanent Share Catalog Card */}
              <div className="flex flex-col justify-between rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-wide text-emerald-800">
                    Permanent Catalog Link
                  </p>
                  <p className="mt-1 truncate rounded-lg bg-white px-3 py-1.5 text-sm font-medium text-slate-700 border border-emerald-100">
                    {catalogUrl}
                  </p>
                </div>
                <div className="mt-3 flex gap-2.5">
                  <a
                    href={whatsappShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700"
                  >
                    <Share2 className="h-4 w-4" />
                    Share on WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyCatalogLink}
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="h-4 w-4 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>
            </section>

            {/* Error Banner if Firestore/API needs setup */}
            {dataError && (
              <div
                role="alert"
                className="rounded-2xl border border-red-200 bg-red-50 p-5 text-base font-medium text-red-900"
              >
                <p className="font-bold">Could not load products</p>
                <p className="mt-1 text-sm text-red-800">{dataError}</p>
              </div>
            )}

            {/* Manage Products Section */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
              <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Manage Products</h2>
                  <p className="text-sm text-slate-600">
                    Any change you make updates your public catalog automatically.
                  </p>
                </div>

                {products.length > 0 && (
                  <div className="relative w-full sm:w-72">
                    <Search className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="search"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search your products..."
                      className="min-h-11 w-full rounded-xl border border-slate-300 py-2 pr-4 pl-11 text-base focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {loadingData ? (
                <div className="flex flex-col items-center justify-center py-16 text-slate-500">
                  <Loader2 className="h-9 w-9 animate-spin text-blue-600" />
                  <p className="mt-3 text-base font-medium">Loading your products...</p>
                </div>
              ) : products.length === 0 ? (
                <div className="py-16 text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                    <Package className="h-8 w-8" />
                  </div>
                  <h3 className="mt-4 text-xl font-bold text-slate-900">No products yet</h3>
                  <p className="mt-1 text-base text-slate-600">
                    Tap &ldquo;Add New Product&rdquo; to upload your first product photo and price.
                  </p>
                  <button
                    type="button"
                    onClick={() => setView('add')}
                    className="mt-6 inline-flex min-h-13 items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-base font-bold text-white hover:bg-blue-700"
                  >
                    <Plus className="h-5 w-5" />
                    Add First Product
                  </button>
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="py-12 text-center text-slate-600">
                  No products match &ldquo;{searchTerm}&rdquo;.
                </div>
              ) : (
                <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredProducts.map((product) => {
                    const isAvailable = product.available !== false;
                    return (
                      <article
                        key={product.id}
                        className={`flex flex-col overflow-hidden rounded-2xl border transition ${
                          isAvailable
                            ? 'border-slate-200 bg-white'
                            : 'border-amber-200 bg-amber-50/30'
                        }`}
                      >
                        <div className="relative border-b border-slate-100 bg-white">
                          <ProductImage src={product.imageUrl} alt={product.name} className="h-52" />
                          {!isAvailable && (
                            <span className="absolute top-3 left-3 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                              Unavailable
                            </span>
                          )}
                          {product.category && (
                            <span className="absolute top-3 right-3 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                              {product.category}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-1 flex-col p-4">
                          <h3 className="line-clamp-2 text-lg font-bold text-slate-900">
                            {product.name}
                          </h3>
                          <p className="mt-1 text-2xl font-bold text-blue-700">
                            {formatPrice(product.price)}
                          </p>
                          {product.description && (
                            <p className="mt-2 line-clamp-2 text-sm text-slate-600">
                              {product.description}
                            </p>
                          )}

                          <div className="mt-auto pt-4 space-y-2.5">
                            <div className="grid grid-cols-2 gap-2.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingProduct(product);
                                  setView('edit');
                                }}
                                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base font-semibold text-slate-800 hover:bg-slate-50"
                              >
                                <Pencil className="h-4 w-4" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setProductToDelete(product)}
                                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-base font-semibold text-red-700 hover:bg-red-100"
                              >
                                <Trash2 className="h-4 w-4" />
                                Delete
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleToggleAvailability(product)}
                              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              {isAvailable ? (
                                <>
                                  <EyeOff className="h-4 w-4" />
                                  Mark as Unavailable
                                </>
                              ) : (
                                <>
                                  <Eye className="h-4 w-4 text-emerald-600" />
                                  Show in Catalog Again
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      <ConfirmModal
        open={Boolean(productToDelete)}
        title="Delete Product?"
        message={
          productToDelete
            ? `Are you sure you want to delete "${productToDelete.name}"? It will be removed from your customer catalog immediately.`
            : ''
        }
        confirmLabel="Yes, Delete Product"
        cancelLabel="Keep Product"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setProductToDelete(null)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
