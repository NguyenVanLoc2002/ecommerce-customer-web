type AddressLike = {
  streetAddress: string;
  ward: string;
  district?: string | null;
  city: string;
  postalCode?: string | null;
};

export const formatAddress = (address: AddressLike) =>
  [address.streetAddress, address.ward, address.district, [address.city, address.postalCode].filter(Boolean).join(' ')]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(', ');
