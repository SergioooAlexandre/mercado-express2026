import { base44 } from "@/api/base44Client";

const toList = (result) => (Array.isArray(result) ? result : result?.items || []);

// Endereço padrão salvo na conta do cliente (RLS: cada um vê só os seus).
export async function loadDefaultAddress() {
  try {
    const list = toList(await base44.entities.CustomerAddress.filter({ is_default: true }, { limit: 1 }));
    return list[0] || null;
  } catch {
    return null;
  }
}

export async function saveDefaultAddress(form) {
  const payload = {
    label: "Casa",
    recipient: form.customer_name,
    phone: (form.customer_phone || "").replace(/\D/g, ""),
    cep: form.cep,
    street: form.street,
    street_number: form.street_number,
    complement: form.complement,
    district: form.district,
    city: form.city,
    reference: form.reference,
    address_type: form.address_type,
    is_default: true,
  };

  const existing = toList(await base44.entities.CustomerAddress.filter({ is_default: true }, { limit: 1 }))[0];
  if (existing) return base44.entities.CustomerAddress.update(existing.id, payload);
  return base44.entities.CustomerAddress.create(payload);
}