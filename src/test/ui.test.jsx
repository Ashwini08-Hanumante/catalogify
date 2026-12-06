import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CatalogPage from '../pages/CatalogPage';
import AdminPage from '../pages/AdminPage';

const SAMPLE_PRODUCTS = [
  {
    id: 'p1',
    name: 'Brass Diya Set',
    price: 350,
    category: 'Pooja',
    description: 'Set of 2 pure brass diyas',
    imageUrl: 'https://res.cloudinary.com/demo/image/upload/diya.jpg',
    available: true,
  },
  {
    id: 'p2',
    name: 'Steel Lunch Box',
    price: 599,
    category: 'Kitchen',
    description: '3-container leak-proof tiffin',
    imageUrl: 'https://res.cloudinary.com/demo/image/upload/tiffin.jpg',
    available: true,
  },
];

const SAMPLE_SETTINGS = {
  businessName: 'Sharma Home Store',
  tagline: 'Quality products since 1995',
  logoUrl: '',
  whatsappNumber: '9876543210',
  phoneNumber: '9876543210',
};

describe('Catalogify UI', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('renders public customer catalog with search, category filter, and WhatsApp/Call links', async () => {
    fetch.mockImplementation(async (url) => {
      if (String(url).startsWith('/api/products')) {
        return {
          ok: true,
          json: async () => ({ products: SAMPLE_PRODUCTS }),
        };
      }
      if (String(url).startsWith('/api/settings')) {
        return {
          ok: true,
          json: async () => ({ settings: SAMPLE_SETTINGS }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    render(
      <MemoryRouter initialEntries={['/catalog']}>
        <Routes>
          <Route path="/catalog" element={<CatalogPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: 'Sharma Home Store' })).toBeInTheDocument();
    expect(screen.getByText('Brass Diya Set')).toBeInTheDocument();
    expect(screen.getByText('Steel Lunch Box')).toBeInTheDocument();
    expect(screen.getByText('₹350')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /WhatsApp Us/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Call Now/i })).toBeInTheDocument();

    // Verify images use object-contain
    const img = screen.getByAltText('Brass Diya Set');
    expect(img.className).toContain('object-contain');

    // Filter by category
    fireEvent.click(screen.getByRole('button', { name: 'Kitchen' }));
    expect(screen.queryByText('Brass Diya Set')).not.toBeInTheDocument();
    expect(screen.getByText('Steel Lunch Box')).toBeInTheDocument();

    // Reset to All and test search
    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    fireEvent.change(screen.getByLabelText('Search products'), {
      target: { value: 'Diya' },
    });
    expect(screen.getByText('Brass Diya Set')).toBeInTheDocument();
    expect(screen.queryByText('Steel Lunch Box')).not.toBeInTheDocument();
  });

  it('renders private admin gate when unauthenticated and dashboard + delete confirmation when unlocked', async () => {
    let authenticated = false;

    fetch.mockImplementation(async (url, opts = {}) => {
      const strUrl = String(url);
      if (strUrl === '/api/auth' && (!opts.method || opts.method === 'GET')) {
        return {
          ok: true,
          json: async () => ({ configured: true, authenticated }),
        };
      }
      if (strUrl === '/api/auth' && opts.method === 'POST') {
        authenticated = true;
        return {
          ok: true,
          json: async () => ({ authenticated: true }),
        };
      }
      if (strUrl.startsWith('/api/products') && opts.method === 'DELETE') {
        return {
          ok: true,
          json: async () => ({ deletedId: 'p1' }),
        };
      }
      if (strUrl.startsWith('/api/products')) {
        return {
          ok: true,
          json: async () => ({ products: SAMPLE_PRODUCTS }),
        };
      }
      if (strUrl.startsWith('/api/settings')) {
        return {
          ok: true,
          json: async () => ({ settings: SAMPLE_SETTINGS }),
        };
      }
      if (strUrl.startsWith('/api/remove-bg')) {
        return { ok: true, json: async () => ({ enabled: false }) };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/admin" element={<AdminPage />} />
        </Routes>
      </MemoryRouter>
    );

    // Gate appears first
    expect(await screen.findByText('Private Admin Access')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Private Admin Key'), {
      target: { value: 'tablet-secret' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Unlock Admin Panel/i }));

    // Dashboard loads
    expect(await screen.findByText('Catalogify Admin')).toBeInTheDocument();
    expect(await screen.findByText('Brass Diya Set')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Share on WhatsApp/i })).toHaveAttribute(
      'href',
      expect.stringContaining('wa.me')
    );

    // Delete asks for confirmation first
    const deleteButtons = screen.getAllByRole('button', { name: /Delete/i });
    fireEvent.click(deleteButtons[0]);
    expect(screen.getByText('Delete Product?')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Yes, Delete Product/i }));
    await waitFor(() => {
      expect(screen.queryByText('Brass Diya Set')).not.toBeInTheDocument();
    });
  });
});
