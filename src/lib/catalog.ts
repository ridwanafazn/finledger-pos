export type ProductCategory =
  "Sembako" | "Minuman" | "Makanan" | "Snack" | "Perawatan";

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  price: number;
  unit: string;
  photo: {
    src: string;
    /** Cut out on white, so it must not be cropped. */
    packshot?: boolean;
    /** Tall photo with the brand at the top, which is the part to keep. */
    top?: boolean;
  };
}

/**
 * Static demo catalog. The backend has no product endpoint, so the kiosk
 * uses a local shelf. Prices are in IDR. Photo credits: README.md.
 */
export const PRODUCTS: Product[] = [
  {
    id: "beras-pandan-5kg",
    name: "Beras Pandan Wangi",
    category: "Sembako",
    price: 72_000,
    unit: "5 kg",
    photo: {
      src: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6e/Uncooked_ST25_rice_on_bamboo_surface.jpg/500px-Uncooked_ST25_rice_on_bamboo_surface.jpg",
    },
  },
  {
    id: "minyak-goreng-2l",
    name: "Bimoli Minyak Goreng",
    category: "Sembako",
    price: 38_500,
    unit: "2 L",
    photo: {
      src: "https://images.openfoodfacts.org/images/products/899/262/802/0152/front_id.8.400.jpg",
      top: true,
    },
  },
  {
    id: "telur-ayam-1kg",
    name: "Telur Ayam Negeri",
    category: "Sembako",
    price: 28_000,
    unit: "1 kg",
    photo: {
      src: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c1/Brown-eggs.jpg/500px-Brown-eggs.jpg",
    },
  },
  {
    id: "indomie-goreng-5",
    name: "Indomie Goreng",
    category: "Makanan",
    price: 15_000,
    unit: "5 bungkus",
    photo: {
      src: "https://images.openfoodfacts.org/images/products/008/968/601/0947/front_en.72.400.jpg",
      packshot: true,
    },
  },
  {
    id: "susu-ultra-1l",
    name: "Ultra Milk Full Cream",
    category: "Minuman",
    price: 19_800,
    unit: "1 L",
    photo: {
      src: "https://images.openfoodfacts.org/images/products/899/800/901/0613/front_en.61.400.jpg",
      top: true,
    },
  },
  {
    id: "tehbotol-kotak-6",
    name: "Tehbotol Sosro Kotak",
    category: "Minuman",
    price: 24_000,
    unit: "6 x 250 ml",
    photo: {
      src: "https://images.openfoodfacts.org/images/products/899/600/614/2511/front_en.44.400.jpg",
      top: true,
    },
  },
  {
    id: "kopi-kapal-api",
    name: "Kapal Api Special Mix",
    category: "Minuman",
    price: 21_000,
    unit: "10 x 23 g",
    photo: {
      src: "https://images.openfoodfacts.org/images/products/899/100/213/5376/front_en.11.400.jpg",
      packshot: true,
    },
  },
  {
    id: "chitato-65g",
    name: "Chitato Beef Mala",
    category: "Snack",
    price: 12_500,
    unit: "65 g",
    photo: {
      src: "https://images.openfoodfacts.org/images/products/008/968/673/4065/front_en.9.400.jpg",
      packshot: true,
    },
  },
  {
    id: "lifebuoy-100g",
    name: "Lifebuoy Body Wash",
    category: "Perawatan",
    price: 18_500,
    unit: "100 g",
    photo: {
      src: "https://images.openbeautyfacts.org/images/products/899/999/900/1247/front_en.3.400.jpg",
      packshot: true,
    },
  },
  {
    id: "pepsodent-90g",
    name: "Pepsodent Ultra White",
    category: "Perawatan",
    price: 14_500,
    unit: "90 g",
    photo: {
      src: "https://images.openbeautyfacts.org/images/products/899/999/961/4300/front_id.3.400.jpg",
      packshot: true,
    },
  },
];

export const CATEGORIES: Array<ProductCategory | "Semua"> = [
  "Semua",
  "Sembako",
  "Minuman",
  "Makanan",
  "Snack",
  "Perawatan",
];
