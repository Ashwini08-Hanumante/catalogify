import { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Phone,
  MessageCircle,
  Package,
  X,
  Loader2,
  Store,
} from 'lucide-react';
import { fetchProducts, fetchStoreSettings } from '../lib/api';
import {
  isClientFirebaseEnabled,
  subscribeToPublicProducts,
  subscribeToStoreSettings,
} from '../lib/firebase';
import {
  buildDirectCallHref,
  buildProductInquiryWhatsAppUrl,
  formatPrice,
  getPermanentCatalogUrl,
  normalizeWhatsAppDigits,
} from '../lib/format';
import ProductImage from '../components/ProductImage';

export default function CatalogPage() {
  const [products, setProducts] = useState([]);
  const [settings, setSettings] = useState({
    businessName: 'Our Product Catalog',
    tagline: 'Quality products at honest prices',
    logoUrl: '',
    whatsappNumber: '',
    phoneNumber: '',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedProduct, setSelectedProduct] = useState(null);

  useEffect(() => {
    let active = true;
    let unsubProducts = null;
    let unsubSettings = null;

    async function loadViaApi() {
      try {
        const [items, storeSettings] = await Promise.all([
          fetchProducts({ includeUnavailable: false }),
          fetchStoreSettings(),
        ]);
        if (!active) return;
        setProducts(items);
        if (storeSettings) setSettings((prev) => ({ ...prev, ...storeSettings }));
        setError('');
      } catch (err) {
        if (!active) return;
        setError(err.message || 'Could not load catalog right now.');
      } finally {
        if (active) setLoading(false);
      }
    }

    if (isClientFirebaseEnabled()) {
      unsubProducts = subscribeToPublicProducts(
        (items) => {
          if (!active) return;
          setProducts(items);
          setError('');
          setLoading(false);
        },
        () => {
          // Fallback cleanly to API if client listener hits an issue
          loadViaApi();
        }
      );

      unsubSettings = subscribeToStoreSettings((storeSettings) => {
        if (!active || !storeSettings) return;
        setSettings((prev) => ({ ...prev, ...storeSettings }));
      });
    } else {
      loadViaApi();
    }

    return () => {
      active = false;
      if (typeof unsubProducts === 'function') unsubProducts();
      if (typeof unsubSettings === 'function') unsubSettings();
    };
  }, []);

  useEffect(() => {
    if (settings?.businessName) {
      document.title = `${settings.businessName} – Product Catalog`;
    }
  }, [settings?.businessName]);

  const categories = useMemo(() => {
    const set = new Set();
    for (const item of products) {
      if (item.category && item.category.trim()) {
        set.add(item.category.trim());
      }
    }
    return ['All', ...Array.from(set).sort()];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products.filter((item) => {
      if (item.available === false) return false;
      if (selectedCategory !== 'All' && (item.category || '').trim() !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.category || '').toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q)
      );
    });
  }, [products, searchTerm, selectedCategory]);

  const catalogUrl = getPermanentCatalogUrl();
  const whatsappDigits = normalizeWhatsAppDigits(settings.whatsappNumber);
  const generalWhatsAppHref = whatsappDigits
    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
        `Hello ${settings.businessName || ''}, I am viewing your product catalog (${catalogUrl}).`
      )}`
    : '';
  const callHref = buildDirectCallHref(settings.phoneNumber);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Store Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5">
              {settings.logoUrl ? (
                <img
                  src={settings.logoUrl}
                  alt={settings.businessName}
                  className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-1"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
                  <Store className="h-6 w-6" />
                </div>
              )}
              <div>
                <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                  {settings.businessName}
                </h1>
                {settings.tagline && (
                  <p className="text-sm text-slate-600">{settings.tagline}</p>
                )}
              </div>
            </div>

            {(generalWhatsAppHref || callHref) && (
              <div className="flex flex-wrap items-center gap-2.5">
                {generalWhatsAppHref && (
                  <a
                    href={generalWhatsAppHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700 sm:flex-initial"
                  >
                    <MessageCircle className="h-5 w-5" />
                    WhatsApp Us
                  </a>
                )}
                {callHref && (
                  <a
                    href={callHref}
                    className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 transition hover:bg-slate-50 sm:flex-initial"
                  >
                    <Phone className="h-5 w-5" />
                    Call Now
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Search & Categories */}
          <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative w-full md:max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search products..."
                aria-label="Search products"
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pr-10 pl-11 text-base text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {categories.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${
                      selectedCategory === cat
                        ? 'bg-slate-900 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Catalog Grid */}
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 text-slate-500">
            <Loader2 className="h-10 w-10 animate-spin text-slate-700" />
            <p className="mt-3 text-base font-medium">Loading products...</p>
          </div>
        ) : error ? (
          <div className="mx-auto max-w-lg rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
            <p className="text-lg font-bold text-red-900">Unable to load catalog</p>
            <p className="mt-1 text-sm text-red-700">{error}</p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="mx-auto max-w-md py-20 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Package className="h-8 w-8" />
            </div>
            <h2 className="mt-4 text-xl font-bold text-slate-900">
              {products.length === 0 ? 'Catalog is being updated' : 'No matching products'}
            </h2>
            <p className="mt-1.5 text-base text-slate-600">
              {products.length === 0
                ? 'Please check back soon or contact us directly.'
                : 'Try clearing your search or selecting another category.'}
            </p>
            {(searchTerm || selectedCategory !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setSelectedCategory('All');
                }}
                className="mt-5 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Show All Products
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {filteredProducts.map((product) => {
              const inquiryHref = buildProductInquiryWhatsAppUrl({
                whatsappNumber: settings.whatsappNumber,
                businessName: settings.businessName,
                productName: product.name,
                price: product.price,
                catalogUrl,
              });

              return (
                <article
                  key={product.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:border-slate-300 hover:shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(product)}
                    className="relative block w-full border-b border-slate-100 bg-white text-left focus:outline-none"
                  >
                    <ProductImage src={product.imageUrl} alt={product.name} className="h-60" />
                    {product.category && (
                      <span className="absolute top-3 left-3 rounded-full border border-slate-200 bg-white/95 px-3 py-1 text-xs font-semibold text-slate-700 shadow-xs">
                        {product.category}
                      </span>
                    )}
                  </button>

                  <div className="flex flex-1 flex-col p-4">
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(product)}
                      className="text-left focus:outline-none"
                    >
                      <h2 className="line-clamp-2 text-lg font-bold text-slate-900 group-hover:text-blue-700">
                        {product.name}
                      </h2>
                    </button>

                    <p className="mt-1.5 text-2xl font-bold text-slate-900">
                      {formatPrice(product.price)}
                    </p>

                    {product.description && (
                      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-600">
                        {product.description}
                      </p>
                    )}

                    {inquiryHref && (
                      <div className="mt-auto pt-4">
                        <a
                          href={inquiryHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-800 transition hover:bg-emerald-600 hover:text-white"
                        >
                          <MessageCircle className="h-4 w-4" />
                          Enquire on WhatsApp
                        </a>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Product Detail Lightbox Modal */}
      {selectedProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedProduct.name}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          onClick={() => setSelectedProduct(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedProduct(null)}
              aria-label="Close product details"
              className="absolute top-4 right-4 z-10 rounded-full border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="rounded-xl border border-slate-100 bg-white">
              <ProductImage
                src={selectedProduct.imageUrl}
                alt={selectedProduct.name}
                className="h-80"
              />
            </div>

            <div className="mt-5">
              {selectedProduct.category && (
                <span className="inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  {selectedProduct.category}
                </span>
              )}
              <h2 className="mt-2 text-2xl font-bold text-slate-900">
                {selectedProduct.name}
              </h2>
              <p className="mt-1.5 text-3xl font-bold text-slate-900">
                {formatPrice(selectedProduct.price)}
              </p>
              {selectedProduct.description && (
                <p className="mt-3 whitespace-pre-line text-base leading-relaxed text-slate-600">
                  {selectedProduct.description}
                </p>
              )}

              {(settings.whatsappNumber || settings.phoneNumber) && (
                <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                  {settings.whatsappNumber && (
                    <a
                      href={buildProductInquiryWhatsAppUrl({
                        whatsappNumber: settings.whatsappNumber,
                        businessName: settings.businessName,
                        productName: selectedProduct.name,
                        price: selectedProduct.price,
                        catalogUrl,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-base font-bold text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-5 w-5" />
                      Order / Ask on WhatsApp
                    </a>
                  )}
                  {callHref && (
                    <a
                      href={callHref}
                      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-base font-bold text-slate-800 hover:bg-slate-50"
                    >
                      <Phone className="h-5 w-5" />
                      Call
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Simple Footer */}
      <footer className="mt-12 border-t border-slate-100 bg-slate-50 py-8 text-center">
        <p className="text-sm font-semibold text-slate-700">{settings.businessName}</p>
        <p className="mt-1 text-xs text-slate-500">
          Powered by Catalogify Digital Product Catalog
        </p>
      </footer>
    </div>
  );
}
