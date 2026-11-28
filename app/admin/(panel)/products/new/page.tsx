import Link from 'next/link';
import { emptyProduct } from '@/lib/admin-defaults';
import { ProductForm } from '../ProductForm';

export const metadata = { title: 'Add product' };

export default function NewProduct() {
  return (
    <div className="space-y-6">
      <p className="text-sm"><Link href="/admin/products" className="link">← Products</Link></p>
      <h1 className="text-display-md">Add product</h1>
      <ProductForm initial={emptyProduct} />
    </div>
  );
}
