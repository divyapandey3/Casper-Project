import { useState, useRef, useCallback } from 'react';
import {
  Plane, Hotel, Heart, Smartphone, ShoppingBag, BookOpen,
  Upload, CheckCircle, AlertCircle, FileText, Clock, ChevronDown,
  Car, Train, Globe, Home, X, Eye, Receipt, Filter, Search, Plus
} from 'lucide-react';
import { submitExpense } from '../../services/api';

// ─── Types ────────────────────────────────────────────────────────────────────

type ExpenseStatus = 'Submitted' | 'Awaiting Approval';

type ExpenseType =
  | 'travel'
  | 'hotel'
  | 'wellbeing'
  | 'bpc'
  | 'office_supplies'
  | 'training';

interface BaseExpense {
  invoiceNumber: string;
  type: ExpenseType;
  employeeName: string;
  employeeId: string;
  chargeCode: string;
  amount: number;
  currency: string;
  submittedAt: string;
  status: ExpenseStatus;
  document: string; // filename
  notes?: string;
}

interface TravelExpenseData extends BaseExpense {
  type: 'travel';
  travelType: 'domestic' | 'international';
  transport: 'taxi' | 'flight' | 'train' | 'bus' | 'car_rental';
  fromLocation: string;
  toLocation: string;
  departureDate: string;
  returnDate: string;
  purpose: string;
}

interface HotelExpenseData extends BaseExpense {
  type: 'hotel';
  hotelName: string;
  location: string;
  checkIn: string;
  checkOut: string;
  roomRatePerNight: number;
  numberOfNights: number;
  taxAmount: number;
  taxBreakdown: { name: string; amount: number }[];
  purpose: string;
}

interface WellbeingExpenseData extends BaseExpense {
  type: 'wellbeing';
  category: string;
  description: string;
  purchaseDate: string;
}

interface BPCExpenseData extends BaseExpense {
  type: 'bpc';
  billType: 'phone' | 'wifi' | 'internet' | 'other';
  provider: string;
  billingPeriod: string;
}

interface OfficeSuppliesData extends BaseExpense {
  type: 'office_supplies';
  items: { description: string; quantity: number; unitPrice: number }[];
  purchaseDate: string;
  vendor: string;
}

interface TrainingExpenseData extends BaseExpense {
  type: 'training';
  courseName: string;
  provider: string;
  trainingDate: string;
  justification: string;
}

type ExpenseRecord =
  | TravelExpenseData
  | HotelExpenseData
  | WellbeingExpenseData
  | BPCExpenseData
  | OfficeSuppliesData
  | TrainingExpenseData;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function generateInvoiceNumber(): string {
  const date = new Date();
  const ymd = date.toISOString().slice(0, 10).replace(/-/g, '');
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `EXP-${ymd}-${rand}`;
}

function formatCurrency(amount: number, currency = 'USD') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
}

function statusColor(status: ExpenseStatus) {
  switch (status) {
    case 'Submitted': return 'bg-blue-100 text-blue-700 border-blue-200';

    case 'Awaiting Approval': return 'bg-[#86BC25]/15 text-[#5a8019] border-[#86BC25]/30';
  }
}

function typeLabel(type: ExpenseType) {
  const map: Record<ExpenseType, string> = {
    travel: 'Travel Expense',
    hotel: 'Hotel & Lodging',
    wellbeing: 'Well-being Subsidy',
    bpc: 'BPC',
    office_supplies: 'Office Supplies',
    training: 'Training & Dev',
  };
  return map[type];
}

function typeIcon(type: ExpenseType) {
  switch (type) {
    case 'travel': return <Plane className="h-4 w-4" />;
    case 'hotel': return <Hotel className="h-4 w-4" />;
    case 'wellbeing': return <Heart className="h-4 w-4" />;
    case 'bpc': return <Smartphone className="h-4 w-4" />;
    case 'office_supplies': return <ShoppingBag className="h-4 w-4" />;
    case 'training': return <BookOpen className="h-4 w-4" />;
  }
}

// ─── Shared form field components ────────────────────────────────────────────

function Label({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">
      {children}{required && <span className="text-red-500 ml-1">*</span>}
    </label>
  );
}

function Input({
  value, onChange, placeholder, type = 'text', min, step, error
}: {
  value: string | number; onChange: (v: string) => void;
  placeholder?: string; type?: string; min?: string; step?: string; error?: boolean;
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      min={min}
      step={step}
      className={`w-full px-3 py-2 text-sm border rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#86BC25]/40 transition ${
        error ? 'border-red-400 bg-red-50' : 'border-gray-200 hover:border-gray-300'
      }`}
    />
  );
}

function Select({
  value, onChange, children, error
}: {
  value: string; onChange: (v: string) => void;
  children: React.ReactNode; error?: boolean;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className={`w-full px-3 py-2 text-sm border rounded-lg bg-white appearance-none focus:outline-none focus:ring-2 focus:ring-[#86BC25]/40 transition ${
          error ? 'border-red-400 bg-red-50' : 'border-gray-200 hover:border-gray-300'
        }`}
      >
        {children}
      </select>
      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
    </div>
  );
}

function Textarea({
  value, onChange, placeholder, rows = 3, error
}: {
  value: string; onChange: (v: string) => void;
  placeholder?: string; rows?: number; error?: boolean;
}) {
  return (
    <textarea
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
      className={`w-full px-3 py-2 text-sm border rounded-lg bg-white resize-none focus:outline-none focus:ring-2 focus:ring-[#86BC25]/40 transition ${
        error ? 'border-red-400 bg-red-50' : 'border-gray-200 hover:border-gray-300'
      }`}
    />
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-xs text-red-500 flex items-center gap-1"><AlertCircle className="h-3 w-3" />{message}</p>;
}

// ─── File Upload Component ────────────────────────────────────────────────────

function FileUpload({
  file, onChange, error
}: {
  file: File | null; onChange: (f: File | null) => void; error?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const dropped = e.dataTransfer.files[0];
    if (dropped) validate(dropped);
  }, []);

  function validate(f: File) {
    const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
    if (!allowed.includes(f.type)) return alert('Only PDF, JPG, or PNG files are accepted.');
    if (f.size > 10 * 1024 * 1024) return alert('File size must be under 10 MB.');
    onChange(f);
  }

  return (
    <div
      onDragOver={e => e.preventDefault()}
      onDrop={handleDrop}
      onClick={() => ref.current?.click()}
      className={`relative border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-all ${
        file
          ? 'border-[#86BC25] bg-[#86BC25]/5'
          : error
          ? 'border-red-400 bg-red-50 hover:bg-red-50/80'
          : 'border-gray-200 hover:border-[#86BC25]/50 hover:bg-gray-50'
      }`}
    >
      <input
        ref={ref}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png"
        className="hidden"
        onChange={e => { const f = e.target.files?.[0]; if (f) validate(f); }}
      />
      {file ? (
        <div className="flex items-center justify-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#86BC25]/15 flex items-center justify-center">
            <FileText className="h-5 w-5 text-[#86BC25]" />
          </div>
          <div className="text-left">
            <p className="text-sm font-medium text-gray-800 truncate max-w-[200px]">{file.name}</p>
            <p className="text-xs text-gray-500">{(file.size / 1024).toFixed(1)} KB</p>
          </div>
          <button
            type="button"
            onClick={e => { e.stopPropagation(); onChange(null); }}
            className="ml-auto p-1 rounded-full hover:bg-red-100 text-gray-400 hover:text-red-500 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <>
          <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-2">
            <Upload className="h-5 w-5 text-gray-400" />
          </div>
          <p className="text-sm font-medium text-gray-600">Drop file here or <span className="text-[#86BC25]">browse</span></p>
          <p className="text-xs text-gray-400 mt-1">PDF, JPG, PNG — max 10 MB</p>
        </>
      )}
    </div>
  );
}

// ─── Status Timeline ──────────────────────────────────────────────────────────

function StatusTimeline({ status }: { status: ExpenseStatus }) {
  const steps: ExpenseStatus[] = ['Submitted', 'Awaiting Approval'];
  const currentIdx = steps.indexOf(status);

  return (
    <div className="flex items-center gap-0 mt-1">
      {steps.map((step, i) => {
        const done = i <= currentIdx;
        const active = i === currentIdx;
        return (
          <div key={step} className="flex items-center">
            <div className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border transition-all ${
              active ? statusColor(step) + ' shadow-sm' :
              done ? 'bg-gray-100 text-gray-500 border-gray-200' :
              'bg-white text-gray-300 border-gray-100'
            }`}>
              {done && !active && <CheckCircle className="h-3 w-3" />}
              {active && <Clock className="h-3 w-3" />}
              {step}
            </div>
            {i < steps.length - 1 && (
              <div className={`h-px w-4 mx-0.5 ${done ? 'bg-gray-300' : 'bg-gray-150'}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Expense type cards ───────────────────────────────────────────────────────

const EXPENSE_TYPES: { type: ExpenseType; label: string; desc: string; icon: React.ReactNode; color: string }[] = [
  { type: 'travel',          label: 'Travel Expense',     desc: 'Flights, taxi, train & car rental',    icon: <Plane className="h-6 w-6" />,       color: 'text-blue-600 bg-blue-50 border-blue-100' },
  { type: 'hotel',           label: 'Hotel & Lodging',    desc: 'Accommodation with itemized costs',    icon: <Hotel className="h-6 w-6" />,       color: 'text-indigo-600 bg-indigo-50 border-indigo-100' },
  { type: 'wellbeing',       label: 'Well-being Subsidy', desc: 'Gym, health, fitness & medical',       icon: <Heart className="h-6 w-6" />,       color: 'text-rose-600 bg-rose-50 border-rose-100' },
  { type: 'bpc',             label: 'BPC',                desc: 'Phone bill, WiFi & internet',          icon: <Smartphone className="h-6 w-6" />,  color: 'text-violet-600 bg-violet-50 border-violet-100' },
  { type: 'office_supplies', label: 'Office Supplies',    desc: 'Stationery, equipment & peripherals', icon: <ShoppingBag className="h-6 w-6" />, color: 'text-amber-600 bg-amber-50 border-amber-100' },
  { type: 'training',        label: 'Training & Dev',     desc: 'Courses, certifications & conferences', icon: <BookOpen className="h-6 w-6" />,    color: 'text-[#86BC25] bg-[#86BC25]/10 border-[#86BC25]/20' },
];

// ─── Form components per type ─────────────────────────────────────────────────

interface CommonFields {
  employeeName: string; employeeId: string; chargeCode: string;
  amount: string; currency: string; notes: string;
}

const EMPTY_COMMON: CommonFields = {
  employeeName: '', employeeId: '', chargeCode: '', amount: '', currency: 'USD', notes: ''
};

function CommonSection({
  data, onChange, errors
}: { data: CommonFields; onChange: (k: keyof CommonFields, v: string) => void; errors: Partial<Record<keyof CommonFields, string>> }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <div>
        <Label required>Employee Name</Label>
        <Input value={data.employeeName} onChange={v => onChange('employeeName', v)} placeholder="Full name" error={!!errors.employeeName} />
        <FieldError message={errors.employeeName} />
      </div>
      <div>
        <Label required>Employee ID</Label>
        <Input value={data.employeeId} onChange={v => onChange('employeeId', v)} placeholder="e.g. EMP-00123" error={!!errors.employeeId} />
        <FieldError message={errors.employeeId} />
      </div>
      <div>
        <Label required>Charge Code</Label>
        <Input value={data.chargeCode} onChange={v => onChange('chargeCode', v)} placeholder="e.g. CC-2026-SAP-001" error={!!errors.chargeCode} />
        <FieldError message={errors.chargeCode} />
      </div>
      <div>
        <Label required>Currency</Label>
        <Select value={data.currency} onChange={v => onChange('currency', v)}>
          <option value="USD">USD — US Dollar</option>
          <option value="EUR">EUR — Euro</option>
          <option value="GBP">GBP — British Pound</option>
          <option value="INR">INR — Indian Rupee</option>
          <option value="AED">AED — UAE Dirham</option>
          <option value="SGD">SGD — Singapore Dollar</option>
          <option value="AUD">AUD — Australian Dollar</option>
        </Select>
      </div>
      <div className="col-span-2">
        <Label>Notes / Additional Info</Label>
        <Textarea value={data.notes} onChange={v => onChange('notes', v)} placeholder="Any additional details..." rows={2} />
      </div>
    </div>
  );
}

// Travel Form
function TravelForm({
  common, onCommon, extra, onExtra, file, onFile, errors
}: {
  common: CommonFields; onCommon: (k: keyof CommonFields, v: string) => void;
  extra: Record<string, string>; onExtra: (k: string, v: string) => void;
  file: File | null; onFile: (f: File | null) => void;
  errors: Record<string, string>;
}) {
  return (
    <div className="space-y-5">
      {/* Travel specifics */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label required>Travel Type</Label>
          <Select value={extra.travelType || ''} onChange={v => onExtra('travelType', v)} error={!!errors.travelType}>
            <option value="">Select type</option>
            <option value="domestic">🏠 Domestic</option>
            <option value="international">🌍 International</option>
          </Select>
          <FieldError message={errors.travelType} />
        </div>
        <div>
          <Label required>Mode of Transport</Label>
          <Select value={extra.transport || ''} onChange={v => onExtra('transport', v)} error={!!errors.transport}>
            <option value="">Select transport</option>
            <option value="flight">✈️ Flight</option>
            <option value="taxi">🚕 Taxi / Cab</option>
            <option value="train">🚂 Train</option>
            <option value="bus">🚌 Bus</option>
            <option value="car_rental">🚗 Car Rental</option>
          </Select>
          <FieldError message={errors.transport} />
        </div>
        <div>
          <Label required>From Location</Label>
          <Input value={extra.fromLocation || ''} onChange={v => onExtra('fromLocation', v)} placeholder="City / Airport" error={!!errors.fromLocation} />
          <FieldError message={errors.fromLocation} />
        </div>
        <div>
          <Label required>To Location</Label>
          <Input value={extra.toLocation || ''} onChange={v => onExtra('toLocation', v)} placeholder="City / Airport" error={!!errors.toLocation} />
          <FieldError message={errors.toLocation} />
        </div>
        <div>
          <Label required>Departure Date</Label>
          <Input type="date" value={extra.departureDate || ''} onChange={v => onExtra('departureDate', v)} error={!!errors.departureDate} />
          <FieldError message={errors.departureDate} />
        </div>
        <div>
          <Label required>Return Date</Label>
          <Input type="date" value={extra.returnDate || ''} onChange={v => onExtra('returnDate', v)} error={!!errors.returnDate} />
          <FieldError message={errors.returnDate} />
        </div>
        <div className="col-span-2">
          <Label required>Purpose / Business Justification</Label>
          <Textarea value={extra.purpose || ''} onChange={v => onExtra('purpose', v)} placeholder="Describe the business purpose of this travel..." error={!!errors.purpose} />
          <FieldError message={errors.purpose} />
        </div>
        <div>
          <Label required>Total Amount</Label>
          <Input type="number" value={common.amount} onChange={v => onCommon('amount', v)} placeholder="0.00" min="0" step="0.01" error={!!errors.amount} />
          <FieldError message={errors.amount} />
        </div>
      </div>
      <CommonSection data={common} onChange={onCommon} errors={errors} />
      <div>
        <Label required>Supporting Document (Receipt / Invoice)</Label>
        <FileUpload file={file} onChange={onFile} error={!!errors.file} />
        <FieldError message={errors.file} />
      </div>
    </div>
  );
}

// Hotel Form
function HotelForm({
  common, onCommon, extra, onExtra, file, onFile, errors
}: {
  common: CommonFields; onCommon: (k: keyof CommonFields, v: string) => void;
  extra: Record<string, string>; onExtra: (k: string, v: string) => void;
  file: File | null; onFile: (f: File | null) => void;
  errors: Record<string, string>;
}) {
  const nights = (extra.checkIn && extra.checkOut)
    ? Math.max(0, Math.round((new Date(extra.checkOut).getTime() - new Date(extra.checkIn).getTime()) / 86400000))
    : 0;
  const roomRate = parseFloat(extra.roomRate || '0');
  const taxAmount = parseFloat(extra.taxAmount || '0');
  const total = roomRate * nights + taxAmount;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <Label required>Hotel Name</Label>
          <Input value={extra.hotelName || ''} onChange={v => onExtra('hotelName', v)} placeholder="e.g. Marriott Downtown" error={!!errors.hotelName} />
          <FieldError message={errors.hotelName} />
        </div>
        <div>
          <Label required>Location (City, Country)</Label>
          <Input value={extra.location || ''} onChange={v => onExtra('location', v)} placeholder="e.g. Dubai, UAE" error={!!errors.location} />
          <FieldError message={errors.location} />
        </div>
        <div>
          <Label required>Purpose / Business Reason</Label>
          <Input value={extra.purpose || ''} onChange={v => onExtra('purpose', v)} placeholder="e.g. Client visit" error={!!errors.purpose} />
          <FieldError message={errors.purpose} />
        </div>
        <div>
          <Label required>Check-in Date</Label>
          <Input type="date" value={extra.checkIn || ''} onChange={v => onExtra('checkIn', v)} error={!!errors.checkIn} />
          <FieldError message={errors.checkIn} />
        </div>
        <div>
          <Label required>Check-out Date</Label>
          <Input type="date" value={extra.checkOut || ''} onChange={v => onExtra('checkOut', v)} error={!!errors.checkOut} />
          <FieldError message={errors.checkOut} />
        </div>
      </div>

      {/* Itemized cost breakdown */}
      <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Itemized Cost Breakdown</p>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <Label required>Room Rate / Night</Label>
            <Input type="number" value={extra.roomRate || ''} onChange={v => onExtra('roomRate', v)} placeholder="0.00" min="0" step="0.01" error={!!errors.roomRate} />
            <FieldError message={errors.roomRate} />
          </div>
          <div>
            <Label>No. of Nights</Label>
            <div className="px-3 py-2 text-sm border border-gray-200 rounded-lg bg-gray-100 text-gray-700 font-medium">
              {nights} night{nights !== 1 ? 's' : ''}
            </div>
          </div>
          <div>
            <Label>Room Sub-total</Label>
            <div className="px-3 py-2 text-sm border border-gray-200 rounded-lg bg-gray-100 text-gray-700 font-medium">
              {formatCurrency(roomRate * nights, common.currency)}
            </div>
          </div>
          <div>
            <Label>Tax (VAT / GST)</Label>
            <Input type="number" value={extra.taxAmount || ''} onChange={v => onExtra('taxAmount', v)} placeholder="0.00" min="0" step="0.01" />
          </div>
          <div>
            <Label>Other Fees</Label>
            <Input type="number" value={extra.otherFees || ''} onChange={v => onExtra('otherFees', v)} placeholder="0.00" min="0" step="0.01" />
          </div>
          <div>
            <Label>Total Amount</Label>
            <div className="px-3 py-2 text-sm border border-[#86BC25]/50 rounded-lg bg-[#86BC25]/5 text-[#3d6b12] font-semibold">
              {formatCurrency(total + parseFloat(extra.otherFees || '0'), common.currency)}
            </div>
          </div>
        </div>
      </div>
      <CommonSection data={{ ...common, amount: String(total + parseFloat(extra.otherFees || '0')) }} onChange={onCommon} errors={errors} />
      <div>
        <Label required>Hotel Invoice / Receipt</Label>
        <FileUpload file={file} onChange={onFile} error={!!errors.file} />
        <FieldError message={errors.file} />
      </div>
    </div>
  );
}

// Wellbeing Form
function WellbeingForm({
  common, onCommon, extra, onExtra, file, onFile, errors
}: {
  common: CommonFields; onCommon: (k: keyof CommonFields, v: string) => void;
  extra: Record<string, string>; onExtra: (k: string, v: string) => void;
  file: File | null; onFile: (f: File | null) => void;
  errors: Record<string, string>;
}) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label required>Well-being Category</Label>
          <Select value={extra.category || ''} onChange={v => onExtra('category', v)} error={!!errors.category}>
            <option value="">Select category</option>
            <option value="gym">🏋️ Gym / Fitness Club</option>
            <option value="mental_health">🧠 Mental Health / Counselling</option>
            <option value="medical">💊 Medical / Pharmacy</option>
            <option value="sports">⚽ Sports Equipment</option>
            <option value="yoga">🧘 Yoga / Meditation</option>
            <option value="nutrition">🥗 Nutrition / Dietitian</option>
            <option value="dental">🦷 Dental / Optical</option>
            <option value="other">➕ Other</option>
          </Select>
          <FieldError message={errors.category} />
        </div>
        <div>
          <Label required>Date of Purchase / Service</Label>
          <Input type="date" value={extra.purchaseDate || ''} onChange={v => onExtra('purchaseDate', v)} error={!!errors.purchaseDate} />
          <FieldError message={errors.purchaseDate} />
        </div>
        <div className="col-span-2">
          <Label required>Description</Label>
          <Textarea value={extra.description || ''} onChange={v => onExtra('description', v)} placeholder="Describe the well-being expense..." error={!!errors.description} />
          <FieldError message={errors.description} />
        </div>
        <div>
          <Label required>Amount</Label>
          <Input type="number" value={common.amount} onChange={v => onCommon('amount', v)} placeholder="0.00" min="0" step="0.01" error={!!errors.amount} />
          <FieldError message={errors.amount} />
        </div>
      </div>
      <CommonSection data={common} onChange={onCommon} errors={errors} />
      <div>
        <Label required>Invoice / Receipt</Label>
        <FileUpload file={file} onChange={onFile} error={!!errors.file} />
        <FieldError message={errors.file} />
      </div>
    </div>
  );
}

// BPC Form
function BPCForm({
  common, onCommon, extra, onExtra, file, onFile, errors
}: {
  common: CommonFields; onCommon: (k: keyof CommonFields, v: string) => void;
  extra: Record<string, string>; onExtra: (k: string, v: string) => void;
  file: File | null; onFile: (f: File | null) => void;
  errors: Record<string, string>;
}) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label required>Bill Type</Label>
          <Select value={extra.billType || ''} onChange={v => onExtra('billType', v)} error={!!errors.billType}>
            <option value="">Select bill type</option>
            <option value="phone">📱 Mobile Phone Bill</option>
            <option value="wifi">📶 WiFi / Home Internet</option>
            <option value="internet">🌐 Broadband / LAN</option>
            <option value="device">💻 Work Device Accessory</option>
            <option value="other">➕ Other</option>
          </Select>
          <FieldError message={errors.billType} />
        </div>
        <div>
          <Label required>Service Provider</Label>
          <Input value={extra.provider || ''} onChange={v => onExtra('provider', v)} placeholder="e.g. AT&T, Comcast" error={!!errors.provider} />
          <FieldError message={errors.provider} />
        </div>
        <div>
          <Label required>Billing Period</Label>
          <Input type="month" value={extra.billingPeriod || ''} onChange={v => onExtra('billingPeriod', v)} error={!!errors.billingPeriod} />
          <FieldError message={errors.billingPeriod} />
        </div>
        <div>
          <Label required>Amount</Label>
          <Input type="number" value={common.amount} onChange={v => onCommon('amount', v)} placeholder="0.00" min="0" step="0.01" error={!!errors.amount} />
          <FieldError message={errors.amount} />
        </div>
      </div>
      <CommonSection data={common} onChange={onCommon} errors={errors} />
      <div>
        <Label required>Bill Statement / Invoice</Label>
        <FileUpload file={file} onChange={onFile} error={!!errors.file} />
        <FieldError message={errors.file} />
      </div>
    </div>
  );
}

// Office Supplies Form
function OfficeSuppliesForm({
  common, onCommon, extra, onExtra, file, onFile, errors
}: {
  common: CommonFields; onCommon: (k: keyof CommonFields, v: string) => void;
  extra: Record<string, string>; onExtra: (k: string, v: string) => void;
  file: File | null; onFile: (f: File | null) => void;
  errors: Record<string, string>;
}) {
  const [items, setItems] = useState([{ description: '', quantity: '1', unitPrice: '' }]);

  const total = items.reduce((sum, it) => sum + (parseFloat(it.unitPrice || '0') * parseInt(it.quantity || '1')), 0);

  const updateItem = (i: number, k: string, v: string) => {
    const next = [...items];
    next[i] = { ...next[i], [k]: v };
    setItems(next);
    onCommon('amount', String(next.reduce((s, it) => s + (parseFloat(it.unitPrice || '0') * parseInt(it.quantity || '1')), 0)));
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label required>Vendor / Store</Label>
          <Input value={extra.vendor || ''} onChange={v => onExtra('vendor', v)} placeholder="e.g. Staples, Amazon" error={!!errors.vendor} />
          <FieldError message={errors.vendor} />
        </div>
        <div>
          <Label required>Purchase Date</Label>
          <Input type="date" value={extra.purchaseDate || ''} onChange={v => onExtra('purchaseDate', v)} error={!!errors.purchaseDate} />
          <FieldError message={errors.purchaseDate} />
        </div>
      </div>
      {/* Item lines */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <Label required>Items Purchased</Label>
          <button
            type="button"
            onClick={() => setItems([...items, { description: '', quantity: '1', unitPrice: '' }])}
            className="text-xs text-[#86BC25] font-medium flex items-center gap-1 hover:text-[#6B9E1E]"
          >
            <Plus className="h-3 w-3" /> Add Item
          </button>
        </div>
        <div className="border border-gray-200 rounded-xl overflow-hidden">
          <div className="grid grid-cols-12 gap-2 px-3 py-2 bg-gray-50 text-xs font-semibold text-gray-500 uppercase tracking-wide">
            <div className="col-span-6">Description</div>
            <div className="col-span-2">Qty</div>
            <div className="col-span-3">Unit Price</div>
            <div className="col-span-1"></div>
          </div>
          {items.map((item, i) => (
            <div key={i} className="grid grid-cols-12 gap-2 px-3 py-2 border-t border-gray-100">
              <div className="col-span-6">
                <input
                  value={item.description}
                  onChange={e => updateItem(i, 'description', e.target.value)}
                  placeholder="Item description"
                  className="w-full px-2 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#86BC25]/30"
                />
              </div>
              <div className="col-span-2">
                <input
                  type="number" min="1" value={item.quantity}
                  onChange={e => updateItem(i, 'quantity', e.target.value)}
                  className="w-full px-2 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#86BC25]/30"
                />
              </div>
              <div className="col-span-3">
                <input
                  type="number" min="0" step="0.01" value={item.unitPrice}
                  onChange={e => updateItem(i, 'unitPrice', e.target.value)}
                  placeholder="0.00"
                  className="w-full px-2 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#86BC25]/30"
                />
              </div>
              <div className="col-span-1 flex items-center justify-center">
                {items.length > 1 && (
                  <button type="button" onClick={() => { const n = items.filter((_,j)=>j!==i); setItems(n); onCommon('amount', String(n.reduce((s,it)=>s+(parseFloat(it.unitPrice||'0')*parseInt(it.quantity||'1')),0))); }} className="text-red-400 hover:text-red-600">
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
          <div className="grid grid-cols-12 gap-2 px-3 py-2 bg-[#86BC25]/5 border-t border-[#86BC25]/20">
            <div className="col-span-8 text-sm font-semibold text-gray-700 text-right">Total:</div>
            <div className="col-span-3 text-sm font-bold text-[#3d6b12]">{formatCurrency(total, common.currency)}</div>
          </div>
        </div>
        {errors.items && <FieldError message={errors.items} />}
      </div>
      <CommonSection data={common} onChange={onCommon} errors={errors} />
      <div>
        <Label required>Receipt / Invoice</Label>
        <FileUpload file={file} onChange={onFile} error={!!errors.file} />
        <FieldError message={errors.file} />
      </div>
    </div>
  );
}

// Training Form
function TrainingForm({
  common, onCommon, extra, onExtra, file, onFile, errors
}: {
  common: CommonFields; onCommon: (k: keyof CommonFields, v: string) => void;
  extra: Record<string, string>; onExtra: (k: string, v: string) => void;
  file: File | null; onFile: (f: File | null) => void;
  errors: Record<string, string>;
}) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <Label required>Course / Certification Name</Label>
          <Input value={extra.courseName || ''} onChange={v => onExtra('courseName', v)} placeholder="e.g. SAP S/4HANA Advanced" error={!!errors.courseName} />
          <FieldError message={errors.courseName} />
        </div>
        <div>
          <Label required>Training Provider</Label>
          <Input value={extra.provider || ''} onChange={v => onExtra('provider', v)} placeholder="e.g. Coursera, SAP Learning" error={!!errors.provider} />
          <FieldError message={errors.provider} />
        </div>
        <div>
          <Label required>Training Date</Label>
          <Input type="date" value={extra.trainingDate || ''} onChange={v => onExtra('trainingDate', v)} error={!!errors.trainingDate} />
          <FieldError message={errors.trainingDate} />
        </div>
        <div className="col-span-2">
          <Label required>Business Justification</Label>
          <Textarea value={extra.justification || ''} onChange={v => onExtra('justification', v)} placeholder="How does this training support your role or project?" error={!!errors.justification} />
          <FieldError message={errors.justification} />
        </div>
        <div>
          <Label required>Amount</Label>
          <Input type="number" value={common.amount} onChange={v => onCommon('amount', v)} placeholder="0.00" min="0" step="0.01" error={!!errors.amount} />
          <FieldError message={errors.amount} />
        </div>
      </div>
      <CommonSection data={common} onChange={onCommon} errors={errors} />
      <div>
        <Label required>Payment Receipt / Enrollment Confirmation</Label>
        <FileUpload file={file} onChange={onFile} error={!!errors.file} />
        <FieldError message={errors.file} />
      </div>
    </div>
  );
}

// ─── Step breadcrumb ──────────────────────────────────────────────────────────

function StepBreadcrumb({ steps, current }: { steps: readonly { key: string; label: string }[]; current: number }) {
  return (
    <div className="flex items-center gap-0">
      {steps.map((s, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <div key={s.key} className="flex items-center">
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
              active  ? 'bg-[#86BC25] text-white shadow-sm' :
              done    ? 'bg-[#86BC25]/15 text-[#5a8019]' :
                        'bg-gray-100 text-gray-400'
            }`}>
              {done ? <CheckCircle className="h-3.5 w-3.5" /> : (
                <span className={`w-4 h-4 flex items-center justify-center rounded-full text-[10px] font-bold ${active ? 'bg-white/30' : 'bg-white/60'}`}>{i + 1}</span>
              )}
              {s.label}
            </div>
            {i < steps.length - 1 && <div className={`h-px w-6 mx-1 ${done ? 'bg-[#86BC25]/40' : 'bg-gray-200'}`} />}
          </div>
        );
      })}
    </div>
  );
}

// ─── Upload landing component ─────────────────────────────────────────────────

function UploadLanding({ onFile }: { onFile: (f: File) => void }) {
  const ref = useRef<HTMLInputElement>(null);

  function validate(f: File) {
    const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
    if (!allowed.includes(f.type)) return alert('Only PDF, JPG, or PNG files are accepted.');
    if (f.size > 10 * 1024 * 1024) return alert('File size must be under 10 MB.');
    onFile(f);
  }

  return (
    <div>
      <div
        onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) validate(f); }}
        onClick={() => ref.current?.click()}
        className="flex flex-col items-center justify-center gap-4 border-2 border-dashed border-gray-200 rounded-2xl p-12 cursor-pointer hover:border-[#86BC25]/60 hover:bg-[#86BC25]/3 transition-all group"
      >
        <input ref={ref} type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden"
          onChange={e => { const f = e.target.files?.[0]; if (f) validate(f); }} />
        <div className="w-16 h-16 rounded-2xl bg-gray-100 group-hover:bg-[#86BC25]/10 flex items-center justify-center transition-all">
          <Upload className="h-8 w-8 text-gray-400 group-hover:text-[#86BC25] transition-colors" />
        </div>
        <div className="text-center">
          <p className="text-base font-semibold text-gray-700 group-hover:text-gray-900 transition-colors">
            Drag & drop your invoice here
          </p>
          <p className="text-sm text-gray-400 mt-1">or <span className="text-[#86BC25] font-medium underline underline-offset-2">browse to upload</span></p>
        </div>
      </div>

      {/* Quick type hints */}
      <div className="mt-5">
        <p className="text-xs text-center text-gray-400 font-medium mb-3 uppercase tracking-wide">We automatically detect</p>
        <div className="flex flex-wrap gap-2 justify-center">
          {EXPENSE_TYPES.map(et => (
            <span key={et.type} className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${et.color}`}>
              {et.icon} {et.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Invoice classifier (filename-based simulation) ──────────────────────────

function classifyFromFile(file: File): { type: ExpenseType; confidence: number; reason: string } {
  const name = (file.name + ' ' + file.type).toLowerCase();
  if (/flight|airline|boarding|airfare|air.*ticket|ticket.*air|airways/.test(name))
    return { type: 'travel', confidence: 94, reason: 'Airline / boarding pass detected in filename' };
  if (/travel|taxi|uber|lyft|cab|train|rail|bus|transport|journey|trip/.test(name))
    return { type: 'travel', confidence: 88, reason: 'Travel-related keywords found' };
  if (/hotel|lodge|marriott|hilton|hyatt|inn|resort|accommodation|checkin/.test(name))
    return { type: 'hotel', confidence: 95, reason: 'Hotel / lodging terms detected' };
  if (/gym|health|fitness|medical|doctor|pharmacy|wellness|spa|wellbeing|well.being/.test(name))
    return { type: 'wellbeing', confidence: 91, reason: 'Health & wellness content identified' };
  if (/phone|mobile|telecom|wifi|internet|broadband|vodafone|airtel|verizon|at&t|t.mobile|bill/.test(name))
    return { type: 'bpc', confidence: 90, reason: 'Telecom / connectivity bill detected' };
  if (/office|supplies|stationery|amazon|bestbuy|staples|equipment|purchase/.test(name))
    return { type: 'office_supplies', confidence: 86, reason: 'Office supplies purchase found' };
  if (/training|course|udemy|coursera|certification|conference|workshop|seminar|learning/.test(name))
    return { type: 'training', confidence: 89, reason: 'Training & education content found' };
  return { type: 'travel', confidence: 62, reason: 'No strong signal — defaulted to Travel Expense' };
}

// ─── Submission Tab ───────────────────────────────────────────────────────────

type SubmitStep = 'upload' | 'confirm' | 'form' | 'success';

function ExpenseSubmissionTab({ onSubmitted }: { onSubmitted: (expense: ExpenseRecord) => void }) {
  const [step, setStep] = useState<SubmitStep>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [classifying, setClassifying] = useState(false);
  const [classification, setClassification] = useState<{ type: ExpenseType; confidence: number; reason: string } | null>(null);
  const [selectedType, setSelectedType] = useState<ExpenseType | null>(null);
  const [overrideOpen, setOverrideOpen] = useState(false);

  const [common, setCommon] = useState<CommonFields>(EMPTY_COMMON);
  const [extra, setExtra] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [invoiceNumber, setInvoiceNumber] = useState('');
  // (submitted state replaced by step === 'success')

  const onCommon = (k: keyof CommonFields, v: string) => setCommon(prev => ({ ...prev, [k]: v }));
  const onExtra = (k: string, v: string) => setExtra(prev => ({ ...prev, [k]: v }));

  // Step 1 → Step 2: Upload handler
  function handleFileUploaded(f: File) {
    setFile(f);
    setStep('confirm');
    setClassifying(true);
    setClassification(null);
    // Simulate async classification (1.8 s)
    setTimeout(() => {
      setClassification(classifyFromFile(f));
      setClassifying(false);
    }, 1800);
  }

  // Step 2 → Step 3: Employee confirms classification
  function handleConfirm() {
    const type = selectedType ?? classification!.type;
    setSelectedType(type);
    setStep('form');
  }

  // Step 2 → Step 1: Cancel
  function handleCancel() {
    setFile(null);
    setClassification(null);
    setSelectedType(null);
    setStep('upload');
  }

  function validate(): boolean {
    const e: Record<string, string> = {};

    // Common validations
    if (!common.employeeName.trim()) e.employeeName = 'Employee name is required';
    if (!common.employeeId.trim()) e.employeeId = 'Employee ID is required';
    if (!common.chargeCode.trim()) e.chargeCode = 'Charge code is required';
    if (!common.amount || parseFloat(common.amount) <= 0) e.amount = 'A valid amount greater than 0 is required';
    if (!file) e.file = 'A supporting document (receipt/invoice) must be uploaded';

    // Type-specific validations
    if (selectedType === 'travel') {
      if (!extra.travelType) e.travelType = 'Please select domestic or international';
      if (!extra.transport) e.transport = 'Please select a mode of transport';
      if (!extra.fromLocation?.trim()) e.fromLocation = 'Departure location is required';
      if (!extra.toLocation?.trim()) e.toLocation = 'Destination is required';
      if (!extra.departureDate) e.departureDate = 'Departure date is required';
      if (!extra.returnDate) e.returnDate = 'Return date is required';
      if (extra.departureDate && extra.returnDate && extra.returnDate < extra.departureDate) e.returnDate = 'Return date must be after departure';
      if (!extra.purpose?.trim()) e.purpose = 'Business purpose is required';
    }
    if (selectedType === 'hotel') {
      if (!extra.hotelName?.trim()) e.hotelName = 'Hotel name is required';
      if (!extra.location?.trim()) e.location = 'Location is required';
      if (!extra.checkIn) e.checkIn = 'Check-in date is required';
      if (!extra.checkOut) e.checkOut = 'Check-out date is required';
      if (extra.checkIn && extra.checkOut && extra.checkOut <= extra.checkIn) e.checkOut = 'Check-out must be after check-in';
      if (!extra.roomRate || parseFloat(extra.roomRate) <= 0) e.roomRate = 'Room rate is required';
      if (!extra.purpose?.trim()) e.purpose = 'Business reason is required';
    }
    if (selectedType === 'wellbeing') {
      if (!extra.category) e.category = 'Please select a category';
      if (!extra.purchaseDate) e.purchaseDate = 'Date of purchase is required';
      if (!extra.description?.trim()) e.description = 'Description is required';
    }
    if (selectedType === 'bpc') {
      if (!extra.billType) e.billType = 'Please select a bill type';
      if (!extra.provider?.trim()) e.provider = 'Provider name is required';
      if (!extra.billingPeriod) e.billingPeriod = 'Billing period is required';
    }
    if (selectedType === 'office_supplies') {
      if (!extra.vendor?.trim()) e.vendor = 'Vendor name is required';
      if (!extra.purchaseDate) e.purchaseDate = 'Purchase date is required';
    }
    if (selectedType === 'training') {
      if (!extra.courseName?.trim()) e.courseName = 'Course name is required';
      if (!extra.provider?.trim()) e.provider = 'Training provider is required';
      if (!extra.trainingDate) e.trainingDate = 'Training date is required';
      if (!extra.justification?.trim()) e.justification = 'Business justification is required';
    }

    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit() {
    if (!selectedType) return;
    if (!validate()) {
      // Scroll to first error
      document.querySelector('.border-red-400')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setSubmitting(true);
    const invNum = generateInvoiceNumber();
    setInvoiceNumber(invNum);

    const base: BaseExpense = {
      invoiceNumber: invNum,
      type: selectedType,
      employeeName: common.employeeName,
      employeeId: common.employeeId,
      chargeCode: common.chargeCode,
      amount: parseFloat(common.amount),
      currency: common.currency,
      submittedAt: new Date().toISOString(),
      status: 'Submitted',
      document: file!.name,
      notes: common.notes,
    };

    let record: ExpenseRecord;
    if (selectedType === 'travel') {
      record = { ...base, type: 'travel', travelType: extra.travelType as any, transport: extra.transport as any, fromLocation: extra.fromLocation, toLocation: extra.toLocation, departureDate: extra.departureDate, returnDate: extra.returnDate, purpose: extra.purpose };
    } else if (selectedType === 'hotel') {
      const nights = Math.max(0, Math.round((new Date(extra.checkOut).getTime() - new Date(extra.checkIn).getTime()) / 86400000));
      record = { ...base, type: 'hotel', hotelName: extra.hotelName, location: extra.location, checkIn: extra.checkIn, checkOut: extra.checkOut, roomRatePerNight: parseFloat(extra.roomRate), numberOfNights: nights, taxAmount: parseFloat(extra.taxAmount || '0'), taxBreakdown: [], purpose: extra.purpose };
    } else if (selectedType === 'wellbeing') {
      record = { ...base, type: 'wellbeing', category: extra.category, description: extra.description, purchaseDate: extra.purchaseDate };
    } else if (selectedType === 'bpc') {
      record = { ...base, type: 'bpc', billType: extra.billType as any, provider: extra.provider, billingPeriod: extra.billingPeriod };
    } else if (selectedType === 'office_supplies') {
      record = { ...base, type: 'office_supplies', items: [], purchaseDate: extra.purchaseDate, vendor: extra.vendor };
    } else {
      record = { ...base, type: 'training', courseName: extra.courseName, provider: extra.provider, trainingDate: extra.trainingDate, justification: extra.justification };
    }

    // Persist to localStorage
    const existing = JSON.parse(localStorage.getItem('casper_expenses') || '[]');
    existing.unshift(record);
    localStorage.setItem('casper_expenses', JSON.stringify(existing));

    // Try SAP API (graceful fallback)
    try {
      await submitExpense(record);
    } catch {
      // SAP not reachable — stored locally
    }

    setSubmitting(false);
    setStep('success');
    onSubmitted(record);

    // Progress status after delay (simulate SAP workflow)
    setTimeout(() => {
      const stored = JSON.parse(localStorage.getItem('casper_expenses') || '[]');
      const idx = stored.findIndex((e: ExpenseRecord) => e.invoiceNumber === invNum);
      if (idx !== -1) { stored[idx].status = 'Awaiting Approval'; localStorage.setItem('casper_expenses', JSON.stringify(stored)); }
    }, 8000);
  }

  // ── Step progress breadcrumb ─────────────────────────────────────────────────
  const STEPS = [
    { key: 'upload',  label: 'Upload Invoice' },
    { key: 'confirm', label: 'Review & Confirm' },
    { key: 'form',    label: 'Fill Details' },
    { key: 'success', label: 'Submitted' },
  ] as const;
  const stepIdx = STEPS.findIndex(s => s.key === step);

  // ── STEP 1: Upload ────────────────────────────────────────────────────────────
  if (step === 'upload') {
    return (
      <div className="p-8 max-w-2xl mx-auto">
        {/* Breadcrumb */}
        <StepBreadcrumb steps={STEPS} current={stepIdx} />

        <div className="mt-8 text-center mb-6">
          <div className="inline-flex w-14 h-14 rounded-2xl bg-[#86BC25]/10 items-center justify-center mb-4 border border-[#86BC25]/20">
            <Upload className="h-7 w-7 text-[#86BC25]" />
          </div>
          <h2 className="text-xl font-bold text-gray-800">Upload Your Invoice</h2>
          <p className="text-sm text-gray-500 mt-1">Upload your expense receipt or invoice — we'll automatically identify the expense type for you.</p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8">
          <UploadLanding onFile={handleFileUploaded} />
        </div>

        <p className="text-center text-xs text-gray-400 mt-4">Supported formats: PDF, JPG, PNG · Max file size: 10 MB</p>
      </div>
    );
  }

  // ── STEP 2: Confirm & Classify ────────────────────────────────────────────────
  if (step === 'confirm') {
    const cls = classification;
    const activeType = selectedType ?? cls?.type ?? null;
    const et = activeType ? EXPENSE_TYPES.find(e => e.type === activeType) : null;

    return (
      <div className="p-8 max-w-2xl mx-auto">
        <StepBreadcrumb steps={STEPS} current={stepIdx} />

        <div className="mt-8 mb-6">
          <h2 className="text-xl font-bold text-gray-800">Review & Confirm</h2>
          <p className="text-sm text-gray-500 mt-1">Confirm the uploaded document and the detected expense type before proceeding.</p>
        </div>

        {/* Uploaded file card */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 mb-4">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Uploaded Document</p>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#86BC25]/10 border border-[#86BC25]/20 flex items-center justify-center shrink-0">
              <FileText className="h-6 w-6 text-[#86BC25]" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-gray-800 truncate">{file?.name}</p>
              <p className="text-xs text-gray-400 mt-0.5">{file ? (file.size / 1024).toFixed(1) + ' KB' : ''} · {file?.type || 'document'}</p>
            </div>
            <button
              onClick={handleCancel}
              className="shrink-0 text-xs text-gray-400 hover:text-red-500 flex items-center gap-1 transition px-3 py-1.5 rounded-lg hover:bg-red-50 border border-transparent hover:border-red-100"
            >
              <X className="h-3.5 w-3.5" /> Change
            </button>
          </div>
        </div>

        {/* Classification card */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 mb-6">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Expense Classification</p>

          {classifying ? (
            <div className="flex items-center gap-4 py-4">
              <div className="w-10 h-10 rounded-xl border border-gray-100 bg-gray-50 flex items-center justify-center shrink-0">
                <span className="animate-spin h-5 w-5 border-2 border-[#86BC25] border-t-transparent rounded-full" />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-700">Analysing invoice…</p>
                <p className="text-xs text-gray-400 mt-0.5">Detecting expense type from your document</p>
              </div>
            </div>
          ) : cls ? (
            <>
              {/* Detected result */}
              <div className={`flex items-center gap-4 p-4 rounded-xl border mb-4 ${et?.color ?? 'border-gray-100 bg-gray-50'}`}>
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center border ${et?.color ?? ''} bg-white`}>
                  {et?.icon}
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-gray-800">{et?.label}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{cls.reason}</p>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-xs font-bold text-[#86BC25] bg-[#86BC25]/10 border border-[#86BC25]/20 px-2 py-1 rounded-full">
                    {cls.confidence}% match
                  </span>
                </div>
              </div>

              {/* Override type selector */}
              <div>
                <button
                  type="button"
                  onClick={() => setOverrideOpen(o => !o)}
                  className="text-xs text-gray-500 hover:text-[#86BC25] underline underline-offset-2 transition"
                >
                  {overrideOpen ? '▲ Hide options' : '▼ Not correct? Change expense type'}
                </button>

                {overrideOpen && (
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {EXPENSE_TYPES.map(et2 => (
                      <button
                        key={et2.type}
                        type="button"
                        onClick={() => { setSelectedType(et2.type); setOverrideOpen(false); }}
                        className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border text-center transition-all text-xs font-medium hover:shadow-sm ${
                          activeType === et2.type
                            ? 'border-[#86BC25] bg-[#86BC25]/5 text-[#5a8019]'
                            : 'border-gray-200 bg-white text-gray-600 hover:border-[#86BC25]/40'
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center border ${et2.color}`}>{et2.icon}</div>
                        {et2.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-3 justify-end">
          <button
            onClick={handleCancel}
            className="px-5 py-2.5 text-sm font-medium text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-50 transition"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={classifying || !cls}
            className="flex items-center gap-2 px-6 py-2.5 bg-[#86BC25] text-white text-sm font-semibold rounded-xl hover:bg-[#6B9E1E] disabled:opacity-50 disabled:cursor-not-allowed transition shadow-sm"
          >
            Yes, Proceed <span className="text-lg leading-none">→</span>
          </button>
        </div>
      </div>
    );
  }

  // ── STEP 3: Fill Details ──────────────────────────────────────────────────────
  if (step === 'form') {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <StepBreadcrumb steps={STEPS} current={stepIdx} />

        <div className="mt-6 flex items-center gap-3 mb-6">
          <button
            onClick={() => { setStep('confirm'); setErrors({}); }}
            className="text-sm text-gray-500 hover:text-gray-800 flex items-center gap-1 transition"
          >
            ← Back
          </button>
          {(() => {
            const et = EXPENSE_TYPES.find(e => e.type === selectedType)!;
            return (
              <div className="flex items-center gap-3">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center border ${et.color}`}>{et.icon}</div>
                <div>
                  <h2 className="text-lg font-bold text-gray-800">{et.label}</h2>
                  <p className="text-xs text-gray-500">Fill in all required fields — your document is already attached</p>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Attached document badge */}
        <div className="mb-5 flex items-center gap-3 px-4 py-2.5 bg-[#86BC25]/8 border border-[#86BC25]/25 rounded-xl w-fit">
          <FileText className="h-4 w-4 text-[#86BC25] shrink-0" />
          <span className="text-sm text-[#5a8019] font-medium truncate max-w-xs">{file?.name}</span>
          <span className="text-xs text-gray-400">attached</span>
        </div>

        {/* Error banner */}
        {Object.keys(errors).length > 0 && (
          <div className="mb-5 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-red-700">Please fix the following errors:</p>
              <ul className="mt-1 space-y-0.5">
                {Object.values(errors).map((msg, i) => <li key={i} className="text-sm text-red-600">• {msg}</li>)}
              </ul>
            </div>
          </div>
        )}

        {/* Form (file already uploaded — pass the existing file, hide re-upload) */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6">
          {selectedType === 'travel' && <TravelForm common={common} onCommon={onCommon} extra={extra} onExtra={onExtra} file={file} onFile={setFile} errors={errors} />}
          {selectedType === 'hotel' && <HotelForm common={common} onCommon={onCommon} extra={extra} onExtra={onExtra} file={file} onFile={setFile} errors={errors} />}
          {selectedType === 'wellbeing' && <WellbeingForm common={common} onCommon={onCommon} extra={extra} onExtra={onExtra} file={file} onFile={setFile} errors={errors} />}
          {selectedType === 'bpc' && <BPCForm common={common} onCommon={onCommon} extra={extra} onExtra={onExtra} file={file} onFile={setFile} errors={errors} />}
          {selectedType === 'office_supplies' && <OfficeSuppliesForm common={common} onCommon={onCommon} extra={extra} onExtra={onExtra} file={file} onFile={setFile} errors={errors} />}
          {selectedType === 'training' && <TrainingForm common={common} onCommon={onCommon} extra={extra} onExtra={onExtra} file={file} onFile={setFile} errors={errors} />}
        </div>

        <div className="mt-5 flex items-center justify-between">
          <p className="text-xs text-gray-400"><span className="text-red-400">*</span> Required fields</p>
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="flex items-center gap-2 px-6 py-3 bg-[#86BC25] text-white font-semibold rounded-xl hover:bg-[#6B9E1E] disabled:opacity-60 disabled:cursor-not-allowed transition shadow-sm"
          >
            {submitting ? (
              <><span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" /> Submitting…</>
            ) : (
              <><Receipt className="h-4 w-4" /> Submit Invoice</>
            )}
          </button>
        </div>
      </div>
    );
  }

  // ── STEP 4: Success ───────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      <div className="w-20 h-20 rounded-full bg-[#86BC25]/15 flex items-center justify-center mb-5">
        <CheckCircle className="h-10 w-10 text-[#86BC25]" />
      </div>
      <h2 className="text-2xl font-bold text-gray-800 mb-2">Invoice Submitted!</h2>
      <p className="text-gray-500 mb-1">Your expense has been submitted for review.</p>
      <div className="mt-4 px-5 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm">
        <span className="text-gray-500">Invoice Number: </span>
        <span className="font-mono font-bold text-[#1D1D1B] text-base">{invoiceNumber}</span>
      </div>
      <p className="text-xs text-gray-400 mt-3">Status will progress: Submitted → Awaiting Approval</p>
      <div className="mt-6">
        <button
          onClick={() => {
            setStep('upload');
            setFile(null);
            setClassification(null);
            setSelectedType(null);
            setCommon(EMPTY_COMMON);
            setExtra({});
            setErrors({});
          }}
          className="px-5 py-2.5 bg-[#86BC25] text-white text-sm font-semibold rounded-xl hover:bg-[#6B9E1E] transition"
        >
          Submit Another Expense
        </button>
      </div>
    </div>
  );
}

// ─── Expense Report Tab ───────────────────────────────────────────────────────

function ExpenseReportTab({ refreshKey }: { refreshKey: number }) {
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<ExpenseRecord | null>(null);

  // Load + poll for status updates
  const load = useCallback(() => {
    const stored: ExpenseRecord[] = JSON.parse(localStorage.getItem('casper_expenses') || '[]');
    setExpenses(stored);
  }, []);

  useState(() => { load(); });

  // Reload on new submission
  useState(() => { load(); });

  // Poll for status changes every 3 seconds
  useState(() => {
    const id = setInterval(load, 3000);
    return () => clearInterval(id);
  });

  // Also reload when refreshKey changes
  useState(() => { load(); });

  const filtered = expenses.filter(e => {
    const matchStatus = filterStatus === 'all' || e.status === filterStatus;
    const matchType = filterType === 'all' || e.type === filterType;
    const matchSearch = !search ||
      e.invoiceNumber.toLowerCase().includes(search.toLowerCase()) ||
      e.employeeName.toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchType && matchSearch;
  });

  const statusCounts: Record<string, number> = { all: expenses.length };
  expenses.forEach(e => { statusCounts[e.status] = (statusCounts[e.status] || 0) + 1; });

  return (
    <div className="p-6">
      {/* Summary cards */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Total Submitted', count: expenses.length, color: 'text-gray-700', bg: 'bg-gray-50 border-gray-200' },
          { label: 'Submitted', count: statusCounts['Submitted'] || 0, color: 'text-blue-700', bg: 'bg-blue-50 border-blue-200' },
          { label: 'Awaiting Approval', count: statusCounts['Awaiting Approval'] || 0, color: 'text-[#5a8019]', bg: 'bg-[#86BC25]/10 border-[#86BC25]/30' },
        ].map(c => (
          <div key={c.label} className={`rounded-xl border p-4 ${c.bg}`}>
            <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">{c.label}</p>
            <p className={`text-3xl font-bold mt-1 ${c.color}`}>{c.count}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 mb-4">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by invoice # or name…"
            className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#86BC25]/40"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-gray-400" />
          <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="text-sm border border-gray-200 rounded-xl px-3 py-2 bg-white focus:outline-none">
            <option value="all">All Statuses</option>
            <option value="Submitted">Submitted</option>

            <option value="Awaiting Approval">Awaiting Approval</option>
          </select>
          <select value={filterType} onChange={e => setFilterType(e.target.value)} className="text-sm border border-gray-200 rounded-xl px-3 py-2 bg-white focus:outline-none">
            <option value="all">All Types</option>
            {EXPENSE_TYPES.map(et => <option key={et.type} value={et.type}>{et.label}</option>)}
          </select>
        </div>
        <button onClick={load} className="ml-auto px-3 py-2 text-sm text-gray-500 hover:text-gray-800 border border-gray-200 rounded-xl hover:bg-gray-50 transition">
          ↻ Refresh
        </button>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <Receipt className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No expenses found</p>
          <p className="text-sm mt-1">Submit an expense in the Expense tab to see it here</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Invoice #</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Type</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Employee</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Amount</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Submitted</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((exp, i) => (
                <tr key={exp.invoiceNumber} className={`border-b border-gray-100 hover:bg-gray-50/70 transition ${i % 2 === 0 ? '' : 'bg-gray-50/30'}`}>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-[#1D1D1B]">{exp.invoiceNumber}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="text-gray-500">{typeIcon(exp.type)}</span>
                      <span className="text-gray-700">{typeLabel(exp.type)}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-gray-800">{exp.employeeName}</div>
                    <div className="text-xs text-gray-400">{exp.employeeId}</div>
                  </td>
                  <td className="px-4 py-3 font-semibold text-gray-800">{formatCurrency(exp.amount, exp.currency)}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{new Date(exp.submittedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border ${statusColor(exp.status)}`}>
                      {exp.status === 'Submitted' && <Clock className="h-3 w-3" />}
                      {exp.status === 'Awaiting Approval' && <CheckCircle className="h-3 w-3" />}
                      {exp.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button onClick={() => setSelected(exp)} className="p-1.5 text-gray-400 hover:text-[#86BC25] hover:bg-[#86BC25]/10 rounded-lg transition">
                      <Eye className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Detail modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setSelected(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Invoice Detail</p>
                <h3 className="text-lg font-bold text-gray-800 font-mono">{selected.invoiceNumber}</h3>
              </div>
              <button onClick={() => setSelected(null)} className="p-2 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition"><X className="h-5 w-5" /></button>
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
                {(() => { const et = EXPENSE_TYPES.find(e => e.type === selected.type)!; return <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${et.color}`}>{et.icon}</div>; })()}
                <div>
                  <p className="font-semibold text-gray-800">{typeLabel(selected.type)}</p>
                  <p className="text-xs text-gray-500">{new Date(selected.submittedAt).toLocaleString()}</p>
                </div>
                <div className="ml-auto text-right">
                  <p className="text-xl font-bold text-gray-800">{formatCurrency(selected.amount, selected.currency)}</p>
                  <p className="text-xs text-gray-400">{selected.currency}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                {[
                  ['Employee', selected.employeeName],
                  ['Employee ID', selected.employeeId],
                  ['Charge Code', selected.chargeCode],
                  ['Document', selected.document],
                  ...(selected.type === 'travel' ? [
                    ['Travel Type', (selected as TravelExpenseData).travelType],
                    ['Transport', (selected as TravelExpenseData).transport],
                    ['From', (selected as TravelExpenseData).fromLocation],
                    ['To', (selected as TravelExpenseData).toLocation],
                    ['Purpose', (selected as TravelExpenseData).purpose],
                  ] : []),
                  ...(selected.type === 'hotel' ? [
                    ['Hotel', (selected as HotelExpenseData).hotelName],
                    ['Location', (selected as HotelExpenseData).location],
                    ['Nights', String((selected as HotelExpenseData).numberOfNights)],
                    ['Purpose', (selected as HotelExpenseData).purpose],
                  ] : []),
                  ...(selected.notes ? [['Notes', selected.notes]] : []),
                ].map(([k, v]) => (
                  <div key={k}>
                    <p className="text-xs text-gray-400 font-semibold uppercase tracking-wide">{k}</p>
                    <p className="text-gray-800 mt-0.5 capitalize">{v}</p>
                  </div>
                ))}
              </div>

              <div>
                <p className="text-xs text-gray-400 font-semibold uppercase tracking-wide mb-2">Workflow Status</p>
                <StatusTimeline status={selected.status} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main ExpensePage ─────────────────────────────────────────────────────────

export function ExpensePage() {
  const [activeTab, setActiveTab] = useState<'expense' | 'report'>('expense');
  const [reportRefreshKey, setReportRefreshKey] = useState(0);

  const handleSubmitted = (_: ExpenseRecord) => {
    setReportRefreshKey(k => k + 1);
  };

  return (
    <div className="flex flex-col h-full bg-gray-50">
      {/* Page header */}
      <div className="bg-[#1D1D1B] text-white px-8 py-5">
        <div className="flex items-center gap-3 mb-1">
          <Receipt className="h-6 w-6 text-[#86BC25]" />
          <h1 className="text-xl font-bold">Expense & Reports</h1>
          <span className="ml-2 text-xs px-2 py-0.5 bg-[#86BC25]/20 text-[#86BC25] rounded-full font-medium border border-[#86BC25]/30">SAP Integrated</span>
        </div>
        <p className="text-sm text-gray-400 ml-9">Submit expense invoices and track approval status across SAP workflows</p>

        {/* Tab switcher */}
        <div className="flex gap-1 mt-4 ml-9">
          {[
            { key: 'expense', label: 'Expense', icon: <Receipt className="h-4 w-4" /> },
            { key: 'report', label: 'Expense Report', icon: <FileText className="h-4 w-4" /> },
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => { setActiveTab(tab.key as any); if (tab.key === 'report') setReportRefreshKey(k => k + 1); }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                activeTab === tab.key
                  ? 'bg-[#86BC25] text-white shadow-sm'
                  : 'text-gray-400 hover:text-white hover:bg-white/10'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-auto">
        {activeTab === 'expense' && <ExpenseSubmissionTab onSubmitted={handleSubmitted} />}
        {activeTab === 'report' && <ExpenseReportTab refreshKey={reportRefreshKey} />}
      </div>
    </div>
  );
}
