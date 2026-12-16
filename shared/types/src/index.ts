export type AuthProvider = 'local' | 'google';

export type UserRole = 'owner' | 'staff' | 'admin';

export type ThemeMode = 'light' | 'dark' | 'system';

export type SupportedLanguage = 'en' | 'ur' | 'ps' | 'sd' | 'ar' | 'hi';

export interface NotificationPreferences {
  lowStockAlerts: boolean;
  orderUpdates: boolean;
  paymentReminders: boolean;
  dailySummary: boolean;
}

export interface InvoiceDefaults {
  defaultTaxRate: number;
  paymentTermsDays: number;
  invoiceFooterNote: string;
  showLogoOnInvoice: boolean;
}

export interface UserPreferences {
  theme: ThemeMode;
  language: SupportedLanguage;
  notifications: NotificationPreferences;
  invoiceDefaults: InvoiceDefaults;
  biometricLockEnabled?: boolean;
}

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  theme: 'light',
  language: 'en',
  notifications: {
    lowStockAlerts: true,
    orderUpdates: true,
    paymentReminders: true,
    dailySummary: false,
  },
  invoiceDefaults: {
    defaultTaxRate: 0,
    paymentTermsDays: 7,
    invoiceFooterNote: 'Thank you for your business!',
    showLogoOnInvoice: true,
  },
  biometricLockEnabled: false,
};

export const BUSINESS_CATEGORIES = [
  'Grocery',
  'Hardware',
  'Garment',
  'Retail',
  'Food & Beverage',
  'Services',
  'Wholesale',
  'E-Commerce',
  'Other',
] as const;

export type BusinessCategory = (typeof BUSINESS_CATEGORIES)[number];

export const SUPPORTED_CURRENCIES = ['PKR', 'USD', 'AED', 'SAR', 'GBP', 'EUR'] as const;

export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export interface User {
  id: string;
  name: string;
  fullName: string;
  email: string;
  phoneNumber?: string;
  phone?: string;
  provider: AuthProvider;
  avatarUrl?: string;
  role: UserRole;
  onboardingCompleted: boolean;
  activeBusinessId?: string;
  preferences?: UserPreferences;
  createdAt: string;
  updatedAt: string;
}

export type AuthUser = User;

export type UserProfile = User;

export interface BusinessAddress {
  street?: string;
  city: string;
  state?: string;
  country?: string;
}

export interface BusinessProfile {
  id: string;
  ownerId: string;
  businessName: string;
  businessCategory: string;
  description?: string;
  contactEmail: string;
  contactPhone: string;
  address: BusinessAddress;
  currency: string;
  logoUrl?: string;
  taxId?: string;
  defaultTaxRate?: number;
  defaultLowStockThreshold?: number;
  paymentTermsDays?: number;
  invoiceFooterNote?: string;
  showLogoOnInvoice?: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface GoogleAuthRequest {
  idToken: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  email: string;
  /** 6-digit code sent to the user's email. */
  code: string;
  newPassword: string;
}

export interface MessageResponse {
  message: string;
}

export interface AuthResponse {
  user: AuthUser;
  token: string;
}

export interface ProfileMeResponse {
  user: UserProfile;
  business: BusinessProfile | null;
}

export interface UpdateUserPreferencesInput {
  theme?: ThemeMode;
  language?: SupportedLanguage;
  notifications?: Partial<NotificationPreferences>;
  invoiceDefaults?: Partial<InvoiceDefaults>;
  biometricLockEnabled?: boolean;
}

export interface UpdateUserProfileRequest {
  fullName?: string;
  phoneNumber?: string;
  phone?: string;
  avatarUrl?: string;
  preferences?: UpdateUserPreferencesInput;
}

export type UpdateUserProfileInput = UpdateUserProfileRequest;

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export interface UploadedImageResponse {
  url: string;
  path: string;
  mimeType: string;
  size: number;
}

export interface UpdateUserProfileResponse {
  user: UserProfile;
}

export interface BusinessOnboardingRequest {
  businessName: string;
  businessCategory: string;
  description?: string;
  contactEmail: string;
  contactPhone: string;
  address: BusinessAddress;
  currency?: string;
  logoUrl?: string;
}

export interface BusinessOnboardingResponse {
  user: UserProfile;
  business: BusinessProfile;
}

export interface BusinessMeResponse {
  business: BusinessProfile;
}

export interface UpdateBusinessProfileRequest {
  businessName?: string;
  businessCategory?: string;
  description?: string;
  contactEmail?: string;
  contactPhone?: string;
  address?: Partial<BusinessAddress>;
  currency?: string;
  logoUrl?: string;
  taxId?: string;
  defaultTaxRate?: number;
  defaultLowStockThreshold?: number;
  paymentTermsDays?: number;
  invoiceFooterNote?: string;
  showLogoOnInvoice?: boolean;
}

export interface AccountExportData {
  exportedAt: string;
  user: AuthUser;
  business: BusinessProfile | null;
  summary: {
    productsCount: number;
    contactsCount: number;
    ordersCount: number;
    paymentsCount: number;
  };
  products: Product[];
  contacts: Contact[];
  orders: Order[];
  payments: Payment[];
}

export * from './calculations';

export interface Product {
  id: string;
  businessId: string;
  ownerId: string;
  name: string;
  sku?: string;
  category: string;
  description?: string;
  sellingPrice: number;
  costPrice?: number;
  unit: string;
  stockQuantity: number;
  reorderLevel: number;
  trackStock: boolean;
  isActive: boolean;
  imageUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProductInput {
  name: string;
  sku?: string;
  category?: string;
  description?: string;
  sellingPrice: number;
  costPrice?: number;
  unit?: string;
  stockQuantity?: number;
  reorderLevel?: number;
  trackStock?: boolean;
  isActive?: boolean;
  imageUrl?: string;
}

export interface UpdateProductInput {
  name?: string;
  sku?: string;
  category?: string;
  description?: string;
  sellingPrice?: number;
  costPrice?: number;
  unit?: string;
  stockQuantity?: number;
  reorderLevel?: number;
  trackStock?: boolean;
  isActive?: boolean;
  imageUrl?: string;
}

// ============================================================
// Sprint 3 — CRM Contacts, Orders, Payments, Inventory & Dashboard
// ============================================================

export type ContactType = 'customer' | 'vendor' | 'both';

export interface ContactSummary {
  totalOrders: number;
  completedOrders: number;
  totalBilled: number;
  totalPaid: number;
  balanceDue: number;
}

export interface Contact {
  id: string;
  businessId: string;
  ownerId: string;
  name: string;
  type: ContactType;
  phone?: string;
  email?: string;
  company?: string;
  address?: string;
  notes?: string;
  tags: string[];
  isArchived: boolean;
  summary?: ContactSummary;
  createdAt: string;
  updatedAt: string;
}

export interface CreateContactInput {
  name: string;
  type?: ContactType;
  phone?: string;
  email?: string;
  company?: string;
  address?: string;
  notes?: string;
  tags?: string[];
}

export interface UpdateContactInput extends Partial<CreateContactInput> {
  isArchived?: boolean;
}

export type OrderStatus = 'pending' | 'completed' | 'cancelled';

export interface OrderItemInput {
  productId: string;
  quantity: number;
  unitPrice?: number;
  discount?: number;
}

export interface OrderItem {
  productId: string;
  productName: string;
  sku?: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  lineTotal: number;
  trackStock: boolean;
}

export type PaymentMethod =
  | 'cash'
  | 'bank_transfer'
  | 'card'
  | 'jazzcash'
  | 'easypaisa'
  | 'other';

export interface Payment {
  id: string;
  businessId: string;
  ownerId: string;
  orderId: string;
  orderNumber: string;
  contactId?: string;
  contactName?: string;
  amount: number;
  method: PaymentMethod;
  reference?: string;
  notes?: string;
  paidAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface RecordPaymentInput {
  amount: number;
  method?: PaymentMethod;
  reference?: string;
  notes?: string;
  paidAt?: string;
}

export interface Order {
  id: string;
  businessId: string;
  ownerId: string;
  orderNumber: string;
  contactId?: string;
  contactName?: string;
  contactPhone?: string;
  items: OrderItem[];
  subtotal: number;
  discountType: 'fixed' | 'percent';
  discountValue: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  status: OrderStatus;
  paymentStatus: 'unpaid' | 'partial' | 'paid';
  stockDeducted: boolean;
  notes?: string;
  completedAt?: string;
  cancelledAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrderInput {
  contactId?: string;
  items: OrderItemInput[];
  discountType?: 'fixed' | 'percent';
  discountValue?: number;
  taxRate?: number;
  notes?: string;
  status?: 'pending' | 'completed';
  initialPayment?: RecordPaymentInput;
}

export interface UpdateOrderInput {
  contactId?: string | null;
  items?: OrderItemInput[];
  discountType?: 'fixed' | 'percent';
  discountValue?: number;
  taxRate?: number;
  notes?: string;
}

export interface UpdateOrderStatusInput {
  status: OrderStatus;
  reason?: string;
}

export interface OrderDetailResponse {
  order: Order;
  payments: Payment[];
  contact: Contact | null;
}

export interface ContactDetailResponse {
  contact: Contact;
  summary: ContactSummary;
  orders: Order[];
  payments: Payment[];
}

export interface InvoiceData {
  invoiceNumber: string;
  issuedAt: string;
  business: BusinessProfile;
  contact: Contact | null;
  order: Order;
  payments: Payment[];
  formattedText: string;
}

export type StockMovementType =
  | 'restock'
  | 'adjustment'
  | 'order_deduction'
  | 'order_restore'
  | 'initial';

export interface StockMovement {
  id: string;
  businessId: string;
  ownerId: string;
  productId: string;
  productName: string;
  productSku?: string;
  type: StockMovementType;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  reason?: string;
  orderId?: string;
  orderNumber?: string;
  createdAt: string;
}

export interface RestockProductInput {
  quantity: number;
  reason?: string;
  costPrice?: number;
}

export interface AdjustStockInput {
  delta: number;
  reason?: string;
}

export interface InventoryOverviewResponse {
  products: Product[];
  lowStockProducts: Product[];
  outOfStockCount: number;
  lowStockCount: number;
  trackedCount: number;
  totalUnits: number;
  recentMovements: StockMovement[];
}

export type DashboardPeriod = 'today' | '7d' | '30d' | 'all';

export interface DashboardKpis {
  totalRevenue: number;
  collectedPayments: number;
  pendingReceivables: number;
  completedOrdersCount: number;
  pendingOrdersCount: number;
  cancelledOrdersCount: number;
  totalOrdersCount: number;
  totalProductsCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalContactsCount: number;
}

export interface TopSellingItem {
  productId: string;
  productName: string;
  unit: string;
  quantitySold: number;
  revenue: number;
}

export interface DashboardSummaryResponse {
  period: DashboardPeriod;
  kpis: DashboardKpis;
  topItems: TopSellingItem[];
  recentOrders: Order[];
  recentPayments: Payment[];
  lowStockItems: Product[];
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, string[]>;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: ApiError;
}
