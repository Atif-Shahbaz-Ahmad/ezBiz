import { Product } from "@/types";

export const mockProducts: Product[] = [
  { id: "p-001", businessId: "demo-business", name: "Rice 5kg", category: "Grocery", price: 450, quantity: 4, minimumStock: 5 },
  { id: "p-002", businessId: "demo-business", name: "Sugar 1kg", category: "Grocery", price: 180, quantity: 32, minimumStock: 8 },
  { id: "p-003", businessId: "demo-business", name: "Wall Paint 1L", category: "Hardware", price: 950, quantity: 18, minimumStock: 4 },
  { id: "p-004", businessId: "demo-business", name: "Men's T-Shirt", category: "Garments", price: 1200, quantity: 12, minimumStock: 3 }
];
