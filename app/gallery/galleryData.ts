export type GalleryCategory =
  | "Lifestyle & Inspiration"
  | "Intimate Essentials"
  | "Lingerie & Fashion"
  | "Wellness & Self-Care"
  | "Behind the Brand";

export type GalleryItem = {
  id: string;
  imageUrl: string;
  thumbnailUrl?: string;
  mediaType: "image" | "video";
  category: GalleryCategory;
  title: string;
  description: string;
  alt: string;
  featured: boolean;
  order: number;
  shape: "portrait" | "landscape" | "square";
};

// Curated from the existing, locally hosted brand photography in /public/images.
export const galleryItems: GalleryItem[] = [
  { id: "soft-morning", imageUrl: "/images/home-editorial.webp", mediaType: "image", category: "Lifestyle & Inspiration", title: "A softer kind of morning", description: "An invitation to slow down and make space for yourself.", alt: "Soft, warm-toned ShantyMac Pleasures lifestyle editorial", featured: true, order: 1, shape: "landscape" },
  { id: "quiet-ritual", imageUrl: "/images/discover-still-life.png", mediaType: "image", category: "Wellness & Self-Care", title: "The quiet ritual", description: "Thoughtful details for a personal moment of care.", alt: "An intimate wellness still life arranged with care", featured: true, order: 2, shape: "portrait" },
  { id: "lavender-light", imageUrl: "/images/landing-hero-lavender-satin.png", mediaType: "image", category: "Lingerie & Fashion", title: "Lavender in the light", description: "A study in softness, texture, and self-expression.", alt: "Lavender satin in a softly lit editorial scene", featured: true, order: 3, shape: "portrait" },
  { id: "considered-details", imageUrl: "/images/shop-editorial.webp", mediaType: "image", category: "Intimate Essentials", title: "Considered details", description: "Intimate essentials, selected with confidence in mind.", alt: "ShantyMac Pleasures intimate essentials editorial", featured: true, order: 4, shape: "landscape" },
  { id: "brand-story", imageUrl: "/images/about.jpeg", mediaType: "image", category: "Behind the Brand", title: "A story from Montego Bay", description: "The spirit and point of view behind ShantyMac Pleasures.", alt: "ShantyMac Pleasures brand story photography from Jamaica", featured: true, order: 5, shape: "portrait" },
  { id: "evening-glow", imageUrl: "/images/landing-hero.png", mediaType: "image", category: "Lifestyle & Inspiration", title: "An evening to yourself", description: "Make room for the moments that are entirely your own.", alt: "Warm, intimate ShantyMac Pleasures lifestyle campaign", featured: true, order: 6, shape: "square" },
  { id: "satin-hour", imageUrl: "/images/bg1.jpg", mediaType: "image", category: "Lingerie & Fashion", title: "The satin hour", description: "An editorial celebration of comfort and confidence.", alt: "Tasteful lingerie editorial in a softly styled bedroom", featured: false, order: 7, shape: "landscape" },
  { id: "in-good-company", imageUrl: "/images/shop-hero.png", mediaType: "image", category: "Intimate Essentials", title: "In good company", description: "A considered view of the collection and its details.", alt: "ShantyMac Pleasures collection in a refined editorial setting", featured: false, order: 8, shape: "portrait" },
];

export const galleryCategories = [
  "All",
  "Lifestyle & Inspiration",
  "Intimate Essentials",
  "Lingerie & Fashion",
  "Wellness & Self-Care",
  "Behind the Brand",
] as const;
