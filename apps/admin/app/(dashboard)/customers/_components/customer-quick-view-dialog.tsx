"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog";
import { Pill, dateTime, money, number } from "@/components/admin-ui";
import { Button } from "@workspace/ui/components/button";
import { MapsLinkButton } from "@workspace/ui/components/maps-link-button";
import {
  Avatar,
  AvatarImage,
  AvatarFallback,
} from "@workspace/ui/components/avatar";
import { Separator } from "@workspace/ui/components/separator";
import {
  Mail,
  Phone,
  Calendar,
  ShoppingCart,
  Wallet,
  AlertTriangle,
  CheckCircle2,
  Receipt,
  Globe,
  Clock,
} from "lucide-react";
import { realEmail } from "@workspace/lib/customers";
import type { Customer } from "../customers.types";
import {
  getCustomerInitials,
  getCustomerDisplayName,
  getCustomerDisplayPhone,
} from "../customers.lib";
import Link from "next/link";

interface CustomerQuickViewDialogProps {
  customer: Customer | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CustomerQuickViewDialog({
  customer,
  open,
  onOpenChange,
}: CustomerQuickViewDialogProps) {
  if (!open || !customer) return null;
  const email = realEmail(customer.email);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Customer details</DialogTitle>
          <DialogDescription>
            View customer profile and order history
          </DialogDescription>
        </DialogHeader>

        {customer ? (
          <div className="space-y-6">
            {/* Profile Header */}
            <div className="flex items-start gap-4">
              <Avatar className="h-20 w-20">
                {customer.avatarUrl && (
                  <AvatarImage
                    src={customer.avatarUrl}
                    alt=""
                  />
                )}
                <AvatarFallback className="bg-primary-soft text-lg text-primary-ink">
                  {getCustomerInitials(customer)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-center gap-2">
                  <h3 dir="auto" className="min-w-0 text-left text-lg font-semibold [overflow-wrap:anywhere]">
                    {getCustomerDisplayName(customer)}
                  </h3>
                  {customer.isSuspended && (
                    <AlertTriangle className="size-5 shrink-0 text-destructive-foreground" aria-label="Suspended" />
                  )}
                  {!customer.isVerified && !customer.isSuspended && (
                    <AlertTriangle className="size-5 shrink-0 text-accent-ink" aria-label="Not verified" />
                  )}
                  {customer.isVerified && !customer.isSuspended && (
                    <CheckCircle2 className="size-5 shrink-0 text-success" aria-label="Verified" />
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Pill className="capitalize">{customer.role || "customer"}</Pill>
                  {customer.isVerified && <Pill tone="success">Verified</Pill>}
                  {customer.isSuspended && <Pill tone="danger">Suspended</Pill>}
                  {customer.isGuest && <Pill>Guest</Pill>}
                </div>
              </div>
            </div>

            <Separator />

            {/* Contact Information */}
            <div className="space-y-3">
              <h4 className="font-semibold text-sm">Contact</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="flex items-center gap-2 text-sm">
                  <Mail className="size-4 shrink-0 text-muted-foreground" />
                  <span className="text-muted-foreground">Email:</span>
                  {email ? (
                    <a href={`mailto:${email}`} className="min-w-0 truncate hover:underline">
                      {email}
                    </a>
                  ) : (
                    <span>—</span>
                  )}
                </div>
                {(() => {
                  const displayPhone = getCustomerDisplayPhone(customer);
                  return displayPhone ? (
                    <div className="flex items-center gap-2 text-sm">
                      <Phone className="size-4 shrink-0 text-muted-foreground" />
                      <span className="text-muted-foreground">Phone:</span>
                      <a
                        href={`tel:${displayPhone}`}
                        className="hover:underline"
                      >
                        {displayPhone}
                      </a>
                    </div>
                  ) : null;
                })()}
                <div className="flex items-center gap-2 text-sm">
                  <Calendar className="size-4 shrink-0 text-muted-foreground" />
                  <span className="text-muted-foreground">Joined:</span>
                  <span>{dateTime(customer.createdAt)}</span>
                </div>
                {customer.lastSignIn?.state === "known" && (
                  <div className="flex items-center gap-2 text-sm">
                    <Clock className="size-4 shrink-0 text-muted-foreground" />
                    <span className="text-muted-foreground">Last sign-in:</span>
                    <span>{dateTime(customer.lastSignIn.at)}</span>
                  </div>
                )}
                {customer.timezone && (
                  <div className="flex items-center gap-2 text-sm">
                    <Globe className="size-4 shrink-0 text-muted-foreground" />
                    <span className="text-muted-foreground">Timezone:</span>
                    <span>{customer.timezone}</span>
                  </div>
                )}
              </div>
            </div>

            <Separator />

            {/* Order Statistics */}
            <div className="space-y-3">
              <h4 className="font-semibold text-sm">Orders</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                <div className="p-4 border rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <ShoppingCart className="size-4 shrink-0 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">
                      Orders
                    </span>
                  </div>
                  <p className="text-lg font-bold tabular-nums">
                    {number(customer.totalOrders ?? 0)}
                  </p>
                </div>
                <div className="p-4 border rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <Wallet className="size-4 shrink-0 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">
                      Total spent (EGP sales)
                    </span>
                  </div>
                  <p className="text-lg font-bold tabular-nums">
                    {money(customer.totalSpent ?? 0)}
                  </p>
                </div>
                <div className="p-4 border rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <Receipt className="size-4 shrink-0 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">
                      Average order value
                    </span>
                  </div>
                  <p className="text-lg font-bold tabular-nums">
                    {money(customer.averageOrder ?? 0)}
                  </p>
                </div>
              </div>
              {customer.lastOrderDate && (
                <div className="text-sm text-muted-foreground">
                  Last order: {dateTime(customer.lastOrderDate)}
                </div>
              )}
            </div>

            {/* Addresses */}
            {customer.addresses && customer.addresses.length > 0 && (
              <>
                <Separator />
                <div className="space-y-3">
                  <h4 className="font-semibold text-sm">Addresses</h4>
                  <div className="space-y-3">
                    {customer.addresses.map((address) => (
                      <div
                        key={address.id}
                        className="p-3 border rounded-lg space-y-2"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-medium">
                                {address.fullName}
                              </span>
                              {address.isDefault && (
                                <Pill>Default</Pill>
                              )}
                              {address.addressType && (
                                <Pill className="capitalize">{address.addressType}</Pill>
                              )}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              <div>{address.phone}</div>
                              <div>
                                {address.addressLine1}
                                {address.addressLine2 &&
                                  `, ${address.addressLine2}`}
                              </div>
                              <div>
                                {address.city}, {address.state}{" "}
                                {address.postalCode}
                              </div>
                              <div>{address.country}</div>
                            </div>
                          </div>
                          <MapsLinkButton
                            type="location"
                            latitude={address.latitude}
                            longitude={address.longitude}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Actions */}
            <Separator />
            <div className="flex gap-2">
              <Button asChild variant="outline">
                <Link href={`/customers/${customer.id}`}>View full profile</Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            Customer not found
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
