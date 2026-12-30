import { api } from "@/lib/api";
import type {
  Availability,
  ProductResponse,
  StoreAvailability,
} from "@/types/api";

export const CATEGORIES = [
  "Sembako",
  "Minuman",
  "Makanan",
  "Snack",
  "Perawatan",
] as const;

export type ProductCategory = (typeof CATEGORIES)[number];

export const AVAILABILITY_LABEL: Record<Availability, string> = {
  AVAILABLE: "Tersedia",
  LOW: "Sisa sedikit",
  OUT: "Habis",
};

/** Photos for the sign-in page, which has no session to load products with. */
export const SAMPLE_PRODUCTS: Array<
  Pick<ProductResponse, "imageUrl" | "imageFit">
> = [
  {
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6e/Uncooked_ST25_rice_on_bamboo_surface.jpg/500px-Uncooked_ST25_rice_on_bamboo_surface.jpg",
    imageFit: "COVER",
  },
  {
    imageUrl:
      "https://images.openfoodfacts.org/images/products/899/262/802/0152/front_id.8.400.jpg",
    imageFit: "TOP",
  },
  {
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c1/Brown-eggs.jpg/500px-Brown-eggs.jpg",
    imageFit: "COVER",
  },
];

/** Leaves out empty values, so the same filter is always the same URL. */
export function toQuery(
  values: Record<string, string | number | undefined>,
): string {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(values)) {
    if (value !== undefined && value !== "") query.set(name, String(value));
  }
  return query.toString();
}

export async function fetchProduct(
  sku: string,
  locationId?: string,
): Promise<ProductResponse> {
  const { data } = await api.get<ProductResponse>(
    `/products/${encodeURIComponent(sku)}?${toQuery({ locationId })}`,
    { skipErrorToast: true },
  );
  return data;
}

export const availabilityUrl = (sku: string, q: string, page: number) =>
  `/products/${encodeURIComponent(sku)}/availability?${toQuery({ q, page, size: 8 })}`;

/** The list components need an id on every row. */
export const storeRow = (item: StoreAvailability) => ({
  ...item,
  id: item.location.id,
});

export interface ProductForm {
  sku: string;
  name: string;
  category: string;
  unit: string;
  price: string;
  imageUrl: string;
  imageFit: ProductResponse["imageFit"];
  status: ProductResponse["status"];
  /** Rows of a bundle; empty for a single product. */
  parts: Array<{ sku: string; quantity: string }>;
}

export type ProductErrors = Partial<
  Record<"sku" | "name" | "unit" | "price" | "parts" | "form", string>
>;

/** The same limits as the backend, which checks them again. */
export function validateProduct(form: ProductForm, bundle: boolean) {
  const errors: ProductErrors = {};
  if (!/^[a-z0-9-]{3,64}$/.test(form.sku.trim())) {
    errors.sku = "Pakai 3 sampai 64 karakter: huruf kecil, angka, atau strip.";
  }
  if (!form.name.trim()) errors.name = "Isi nama produk.";
  if (!form.unit.trim()) errors.unit = "Isi ukurannya, misalnya 5 kg.";
  if (!(Number(form.price) > 0)) errors.price = "Isi harga dalam rupiah.";
  if (
    bundle &&
    (!form.parts.length ||
      form.parts.some(
        (part) => !part.sku.trim() || !(Number(part.quantity) > 0),
      ))
  ) {
    errors.parts = "Isi SKU dan jumlah untuk setiap barang dalam paket.";
  }
  return errors;
}

export async function createProduct(
  form: ProductForm,
): Promise<ProductResponse> {
  const { data } = await api.post<ProductResponse>(
    "/products",
    {
      sku: form.sku.trim(),
      ...editable(form),
      components: form.parts.map((part) => ({
        sku: part.sku.trim(),
        quantity: Number(part.quantity),
      })),
    },
    { skipErrorToast: true },
  );
  return data;
}

export async function updateProduct(
  form: ProductForm,
  version: number,
): Promise<ProductResponse> {
  const { data } = await api.patch<ProductResponse>(
    `/products/${form.sku}`,
    { version, ...editable(form), status: form.status },
    { skipErrorToast: true },
  );
  return data;
}

const editable = (form: ProductForm) => ({
  name: form.name.trim(),
  category: form.category,
  unit: form.unit.trim(),
  price: Number(form.price),
  imageUrl: form.imageUrl.trim(),
  imageFit: form.imageFit,
});
