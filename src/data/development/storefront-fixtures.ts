import type { StorefrontHomeData } from "@/features/storefront/domain/models";

/** Temporary fixture content, including client-supplied concept images, for local UI review only. */
const conceptDisclosure = "Client-supplied concept image · details unverified";

export const developmentStorefrontFixtures: StorefrontHomeData = {
  branches: [
    { id: "development-branch-01", displayName: "Branch 01 · placeholder" },
    { id: "development-branch-02", displayName: "Branch 02 · placeholder" },
    { id: "development-branch-03", displayName: "Branch 03 · placeholder" },
    { id: "development-branch-04", displayName: "Branch 04 · placeholder" },
  ],
  categories: [
    { id: "category-a", label: "Category A" },
    { id: "category-b", label: "Category B" },
    { id: "category-c", label: "Category C" },
    { id: "category-d", label: "Category D" },
  ],
  featuredProducts: [
    {
      id: "illustrative-product-01",
      name: "Illustrative product 01",
      categoryId: "category-a",
      categoryLabel: "Category A",
      description: "Temporary sample content for previewing a future product card.",
      image: {
        src: "/development-fixtures/illustrative-product-01.webp",
        alt: "Client-supplied cap and brand concept collage; product details unverified.",
        disclosure: conceptDisclosure,
      },
    },
    {
      id: "illustrative-product-02",
      name: "Illustrative product 02",
      categoryId: "category-b",
      categoryLabel: "Category B",
      description: "Temporary sample content for previewing a future product card.",
      image: {
        src: "/development-fixtures/illustrative-product-02.webp",
        alt: "Client-supplied apparel and packaging concept collage; item details unverified.",
        disclosure: conceptDisclosure,
      },
    },
    {
      id: "illustrative-product-03",
      name: "Illustrative product 03",
      categoryId: "category-a",
      categoryLabel: "Category A",
      description: "Temporary sample content for previewing a future product card.",
      image: {
        src: "/development-fixtures/illustrative-product-03.webp",
        alt: "Client-supplied tube packaging concept image; product details unverified.",
        disclosure: conceptDisclosure,
      },
    },
    {
      id: "illustrative-product-04",
      name: "Illustrative product 04",
      categoryId: "category-c",
      categoryLabel: "Category C",
      description: "Temporary sample content for previewing a future product card.",
      image: {
        src: "/development-fixtures/illustrative-product-04.webp",
        alt: "Client-supplied product package photograph; product details unverified.",
        disclosure: conceptDisclosure,
      },
    },
    {
      id: "illustrative-product-05",
      name: "Illustrative product 05",
      categoryId: "category-c",
      categoryLabel: "Category C",
      description: "Temporary sample content for previewing a future product card.",
      image: {
        src: "/development-fixtures/illustrative-product-05.webp",
        alt: "Client-supplied packaging concept collage; product details unverified.",
        disclosure: conceptDisclosure,
      },
    },
  ],
};
