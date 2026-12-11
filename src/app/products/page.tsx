"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Package,
  Loader2,
  X,
} from "lucide-react";
import { formatINR } from "@/lib/gst";

type UnitType = "PCS" | "KG" | "BOX" | "NOS" | "SET";

interface ProductDTO {
  id: string;
  sku_code: string;
  name: string;
  description: string | null;
  hsn_sac_code: string;
  unit: UnitType;
  base_price: string | number;
  tax_rate: number;
  is_active: boolean;
}

export default function ProductsPage() {
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [actorRole, setActorRole] = useState<"ADMIN" | "SALESPERSON">("ADMIN");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductDTO | null>(null);
  const [skuCode, setSkuCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [hsnCode, setHsnCode] = useState("");
  const [unit, setUnit] = useState<UnitType>("NOS");
  const [basePrice, setBasePrice] = useState("0");
  const [taxRate, setTaxRate] = useState("18");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/products", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load products.");
        return;
      }
      setProducts(data.products || []);
      if (data.actor?.role) setActorRole(data.actor.role);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const openAddModal = () => {
    setEditingProduct(null);
    setSkuCode("");
    setName("");
    setDescription("");
    setHsnCode("998314");
    setUnit("NOS");
    setBasePrice("");
    setTaxRate("18");
    setIsActive(true);
    setError(null);
    setShowModal(true);
  };

  const openEditModal = (p: ProductDTO) => {
    setEditingProduct(p);
    setSkuCode(p.sku_code);
    setName(p.name);
    setDescription(p.description || "");
    setHsnCode(p.hsn_sac_code);
    setUnit(p.unit);
    setBasePrice(String(p.base_price));
    setTaxRate(String(p.tax_rate));
    setIsActive(p.is_active);
    setError(null);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const endpoint = editingProduct
        ? `/api/products/${editingProduct.id}`
        : "/api/products";
      const method = editingProduct ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku_code: skuCode,
          name,
          description: description || null,
          hsn_sac_code: hsnCode,
          unit,
          base_price: Number(basePrice),
          tax_rate: Number(taxRate),
          is_active: isActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save product.");
        return;
      }
      setShowModal(false);
      fetchProducts();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: ProductDTO) => {
    if (!window.confirm(`Delete product "${p.name}"?`)) return;
    const res = await fetch(`/api/products/${p.id}`, { method: "DELETE" });
    if (res.ok) fetchProducts();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Product Master</h1>
          <p className="text-sm text-slate-500">
            Manage SKUs, HSN/SAC codes, units, base prices, and GST tax slabs
            for Proforma Invoices.
          </p>
        </div>
        {actorRole === "ADMIN" && (
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 self-start rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 shadow-sm"
          >
            <Plus className="h-4 w-4" />
            Add Product / Service
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">SKU &amp; Product</th>
                <th className="px-5 py-3.5">HSN / SAC</th>
                <th className="px-5 py-3.5">Unit</th>
                <th className="px-5 py-3.5">Base Price</th>
                <th className="px-5 py-3.5">GST Slab</th>
                <th className="px-5 py-3.5">Status</th>
                {actorRole === "ADMIN" && (
                  <th className="px-5 py-3.5 text-right">Actions</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-400">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-brand-600" />
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-slate-500">
                    <Package className="mx-auto h-7 w-7 text-slate-300" />
                    <p className="mt-2 text-sm">No products added yet.</p>
                  </td>
                </tr>
              ) : (
                products.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4">
                      <p className="font-mono text-[11px] font-semibold text-brand-700">
                        {p.sku_code}
                      </p>
                      <p className="font-semibold text-slate-900">{p.name}</p>
                      {p.description && (
                        <p className="text-xs text-slate-500 max-w-md truncate">
                          {p.description}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-slate-700">
                      {p.hsn_sac_code}
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-700">{p.unit}</td>
                    <td className="px-5 py-4 font-semibold text-slate-900">
                      {formatINR(p.base_price)}
                    </td>
                    <td className="px-5 py-4 text-xs font-semibold text-slate-700">
                      {p.tax_rate}% GST
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          p.is_active
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {p.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    {actorRole === "ADMIN" && (
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                            title="Edit"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                {editingProduct ? "Edit Product" : "Add Product / Service"}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  SKU Code *
                </label>
                <input
                  type="text"
                  required
                  value={skuCode}
                  onChange={(e) => setSkuCode(e.target.value.toUpperCase())}
                  placeholder="SKU-001"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  HSN / SAC Code *
                </label>
                <input
                  type="text"
                  required
                  value={hsnCode}
                  onChange={(e) => setHsnCode(e.target.value)}
                  placeholder="998314"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Product / Service Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Description
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-2.5 text-xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Unit
                </label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as UnitType)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                >
                  <option value="NOS">NOS</option>
                  <option value="PCS">PCS</option>
                  <option value="SET">SET</option>
                  <option value="BOX">BOX</option>
                  <option value="KG">KG</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Base Price (₹) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={basePrice}
                  onChange={(e) => setBasePrice(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  GST Rate (%)
                </label>
                <select
                  value={taxRate}
                  onChange={(e) => setTaxRate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                >
                  <option value="0">0%</option>
                  <option value="5">5%</option>
                  <option value="12">12%</option>
                  <option value="18">18%</option>
                  <option value="28">28%</option>
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              Active (available in Proforma Invoice builder)
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Product
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
