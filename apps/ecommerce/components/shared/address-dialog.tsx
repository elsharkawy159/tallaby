"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@workspace/ui/components/button";
import { useTranslations } from "next-intl";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog";
import { Plus, MapPin } from "lucide-react";
import { toast } from "sonner";

import { AddressListStep } from "./address-dialog-steps/address-list-step";
import { AddressFormStep } from "./address-dialog-steps/address-form-step";
import type { AddressFormStepHandle } from "./address-dialog-steps/address-form-step";
import { MapLocationStep } from "./address-dialog-steps/map-location-step";
import type { AddressData } from "../address/address.schema";
import {
  getAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
} from "@/actions/customer";
import { useServerMessage } from "@/hooks/use-server-message";

type DialogStep = "list" | "map" | "form";

interface AddressDialogProps {
  address?: AddressData;
  trigger?: React.ReactElement;
  onSuccess?: (address: AddressData) => void;
  onAddressSelect?: (address: AddressData) => void;
  defaultOpen?: boolean;
  initialStep?: DialogStep;
}

export const AddressDialog = ({
  address,
  trigger,
  onSuccess,
  onAddressSelect,
  defaultOpen = false,
  initialStep = "list",
}: AddressDialogProps) => {
  const t = useTranslations("addresses");
  const say = useServerMessage();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [currentStep, setCurrentStep] = useState<DialogStep>("list");
  const [editingAddress, setEditingAddress] = useState<AddressData | null>(
    null
  );
  const [selectedLocation, setSelectedLocation] = useState<{
    latitude: number;
    longitude: number;
    address?: string;
    city?: string;
    state?: string;
    country?: string;
    area?: string;
    street?: string;
    building?: string;
    postalCode?: string;
  } | null>(null);
  const [addresses, setAddresses] = useState<AddressData[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isFormPending, setIsFormPending] = useState(false);
  const formStepRef = useRef<AddressFormStepHandle>(null);

  // Load addresses when dialog opens
  useEffect(() => {
    if (isOpen) {
      loadAddresses();
    }
  }, [isOpen]);

  // Set editing address if provided
  useEffect(() => {
    if (address) {
      setEditingAddress(address);
    }
  }, [address]);

  // Reset state when dialog opens
  useEffect(() => {
    if (isOpen) {
      if (address) {
        setCurrentStep("form");
      } else {
        setCurrentStep(initialStep);
        setEditingAddress(null);
      }
      setSelectedLocation(null);
      setIsFormPending(false);
    }
  }, [isOpen, address, initialStep]);

  const loadAddresses = async () => {
    setIsLoading(true);
    try {
      const result = await getAddresses();
      if (result.success && result.data) {
        setAddresses(result.data as AddressData[]);
      }
    } catch (error) {
      console.error("Failed to load addresses:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (!open) {
      setCurrentStep("list");
      setEditingAddress(null);
      setSelectedLocation(null);
    }
  };

  // Handle address selection
  const handleAddressSelect = (selectedAddress: AddressData) => {
    onAddressSelect?.(selectedAddress);
    toast.success(t("addressSelected"));
    setIsOpen(false);
  };

  // Handle add new address
  const handleAddNew = () => {
    setEditingAddress(null);
    setSelectedLocation(null);
    setCurrentStep("map");
  };

  // Handle location confirmation from map
  const handleLocationConfirm = (location: {
    latitude: number;
    longitude: number;
    address?: string;
    city?: string;
    state?: string;
    country?: string;
    area?: string;
    street?: string;
    building?: string;
    postalCode?: string;
  }) => {
    setSelectedLocation(location);
    setCurrentStep("form");
  };

  // Handle previous step navigation
  const handlePreviousStep = () => {
    if (currentStep === "map") {
      setCurrentStep("list");
      setSelectedLocation(null);
    } else if (currentStep === "form") {
      setCurrentStep("map");
    }
  };

  // Handle edit address
  const handleEdit = (addr: AddressData) => {
    setEditingAddress(addr);
    setCurrentStep("form");
  };

  // Handle delete address
  const handleDelete = async (addressId: string) => {
    if (!confirm(t("confirmDeleteAddress"))) {
      return;
    }

    try {
      const result = await deleteAddress(addressId);
      if (result.success) {
        toast.success(t("addressDeleted"));
        await loadAddresses();
        router.refresh();
      } else {
        toast.error(say(result.error, t("failedToDeleteAddress")));
      }
    } catch (error) {
      console.error("Delete error:", error);
      toast.error(t("failedToDeleteAddress"));
    }
  };

  // Handle set default address
  const handleSetDefault = async (addressId: string) => {
    try {
      const result = await setDefaultAddress(addressId);
      if (result.success) {
        toast.success(t("defaultAddressUpdated"));
        await loadAddresses();
        router.refresh();
      } else {
        toast.error(say(result.error, t("failedToSetDefault")));
      }
    } catch (error) {
      console.error("Set default error:", error);
      toast.error(t("failedToSetDefault"));
    }
  };

  // Handle form success
  const handleFormSuccess = async (addressData: AddressData) => {
    // Reload addresses to get fresh data
    await loadAddresses();
    router.refresh();

    onSuccess?.(addressData);
    if (!editingAddress?.id) {
      onAddressSelect?.(addressData);
    }
    setCurrentStep("list");
    setEditingAddress(null);
    setSelectedLocation(null);
    setIsOpen(false);
  };

  // Handle form cancel
  const handleFormCancel = () => {
    if (editingAddress) {
      // If editing, go back to list
      setCurrentStep("list");
      setEditingAddress(null);
      setSelectedLocation(null);
    } else {
      // If adding new, go back to map
      setCurrentStep("map");
    }
  };

  const getStepTitle = () => {
    switch (currentStep) {
      case "list":
        return t("manageAddresses");
      case "map":
        return t("selectLocation");
      case "form":
        return editingAddress?.id ? t("editAddress") : t("addNewAddress");
      default:
        return t("manageAddresses");
    }
  };

  const defaultTrigger = (
    <Button variant="outline" className="gap-2">
      <MapPin className="h-4 w-4" />
      {t("manageAddresses")}
    </Button>
  );

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger || defaultTrigger}</DialogTrigger>

      <DialogContent className="flex max-h-[90vh] sm:max-w-4xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle className="text-lg font-semibold">
            {getStepTitle()}
          </DialogTitle>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {currentStep === "list" && (
            <AddressListStep
              addresses={addresses}
              isLoading={isLoading}
              onAddressSelect={handleAddressSelect}
              onAddNew={handleAddNew}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onSetDefault={handleSetDefault}
            />
          )}

          {currentStep === "map" && (
            <MapLocationStep
              onLocationConfirm={handleLocationConfirm}
              handlePreviousStep={handlePreviousStep}
              initialLocation={
                editingAddress?.latitude && editingAddress?.longitude
                  ? {
                      latitude: editingAddress.latitude,
                      longitude: editingAddress.longitude,
                    }
                  : undefined
              }
            />
          )}

          {currentStep === "form" && (
            <AddressFormStep
              ref={formStepRef}
              address={editingAddress}
              selectedLocation={selectedLocation}
              onSuccess={handleFormSuccess}
              onCancel={handleFormCancel}
              onPendingChange={setIsFormPending}
            />
          )}
        </div>

        {currentStep === "list" && (
          <div className="shrink-0 border-t bg-background px-6 py-4">
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => setIsOpen(false)}
                className="flex-1"
              >
                {t("close")}
              </Button>
              <Button onClick={handleAddNew} className="flex-1 gap-2">
                <Plus className="h-4 w-4" />
                {t("addNewAddress")}
              </Button>
            </div>
          </div>
        )}

        {currentStep === "form" && (
          <div className="shrink-0 border-t bg-background px-6 py-4">
            <div className="flex gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={handleFormCancel}
                disabled={isFormPending}
                className="flex-1"
              >
                {t("cancel")}
              </Button>
              <Button
                type="button"
                onClick={() => formStepRef.current?.submit()}
                disabled={isFormPending}
                className="flex-1"
              >
                {isFormPending
                  ? editingAddress?.id
                    ? t("updating")
                    : t("creating")
                  : editingAddress?.id
                    ? t("updateAddress")
                    : t("saveAddress")}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

// Simple wrapper for address selection (checkout use case)
export const AddressSelectorDialog = ({
  onAddressSelect,
  trigger,
  defaultOpen,
  initialStep,
}: Pick<
  AddressDialogProps,
  "onAddressSelect" | "trigger" | "defaultOpen" | "initialStep"
>) => (
  <AddressDialog
    onAddressSelect={onAddressSelect}
    trigger={trigger}
    defaultOpen={defaultOpen}
    initialStep={initialStep}
  />
);

// Simple wrapper for address management (profile use case)
export const AddressManagerDialog = ({
  onSuccess,
  trigger,
}: Pick<AddressDialogProps, "onSuccess" | "trigger">) => (
  <AddressDialog onSuccess={onSuccess} trigger={trigger} />
);

// Simple wrapper for editing an existing address
export const EditAddressDialog = ({
  address,
  onSuccess,
  trigger,
}: Pick<AddressDialogProps, "address" | "onSuccess" | "trigger">) => (
  <AddressDialog address={address} onSuccess={onSuccess} trigger={trigger} />
);
