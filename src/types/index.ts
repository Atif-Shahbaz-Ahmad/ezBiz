export type BusinessCategory = "Grocery" | "Hardware" | "Garments";

export type User = {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
};

export type Product = {
  id: string;
  businessId: string;
  name: string;
  category: BusinessCategory;
  price: number;
  quantity: number;
  minimumStock: number;
  vendorId?: string;
};
