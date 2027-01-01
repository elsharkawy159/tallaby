import { getGovernorateLabel } from "@workspace/lib/address";
import { CopyButton } from "@/components/admin-ui/copy-button.client";

export interface AddressFields {
  fullName: string;
  phone: string;
  company?: string | null;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  deliveryInstructions?: string | null;
  accessCode?: string | null;
}

/** A customer's address as its parts, Arabic or English, with what the courier needs to know. */
export function AddressLines({ address, name = true }: { address: AddressFields; name?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 text-sm [overflow-wrap:anywhere]">
      {name && <Line text={address.fullName} className="font-semibold" />}
      <Line text={address.company} />
      <Line text={address.addressLine1} />
      <Line text={address.addressLine2} />
      {(address.city || address.state) && (
        <p>
          <bdi>{address.city}</bdi>, <bdi>{getGovernorateLabel(address.state) || address.state}</bdi> {address.postalCode}
        </p>
      )}
      <p>{address.country}</p>
      {address.phone && (
        <p className="flex items-center gap-1">
          <a href={`tel:${address.phone}`} dir="ltr" className="hover:underline">
            {address.phone}
          </a>
          <CopyButton value={address.phone} />
        </p>
      )}
      {address.deliveryInstructions && (
        <p className="text-xs text-muted-foreground">
          Delivery instructions: <bdi className="text-foreground">{address.deliveryInstructions}</bdi>
        </p>
      )}
      {address.accessCode && (
        <p className="text-xs text-muted-foreground">
          Access code: <span className="font-mono text-foreground">{address.accessCode}</span>
        </p>
      )}
    </div>
  );
}

function Line({ text, className }: { text?: string | null; className?: string }) {
  if (!text) return null;
  return (
    <p dir="auto" className={className ? `text-left ${className}` : "text-left"}>
      {text}
    </p>
  );
}
