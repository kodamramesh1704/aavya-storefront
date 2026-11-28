import { brand } from '@/brand.config';
import type { ProductInput } from '@/app/admin/actions';

export const SIZE_PRESETS: Record<string, string[]> = { 'XS–XXL': ['XS', 'S', 'M', 'L', 'XL', 'XXL'], 'Free Size': ['Free Size'], 'One Size': ['One Size'] };

export const emptyProduct: ProductInput = {
  name: '', slug: '', sku: '', category: 'kurtas', subBrand: brand.subBrands[0].slug, collections: [], occasion: [], fabric: '', technique: '',
  price: 0, compareAtPrice: null, colors: [{ name: '', hex: '#8A6A22' }], description: '', details: [], care: [], tags: ['new'], status: 'draft',
  variants: SIZE_PRESETS['XS–XXL'].map((size) => ({ size, stock: 0 })), images: [],
};

