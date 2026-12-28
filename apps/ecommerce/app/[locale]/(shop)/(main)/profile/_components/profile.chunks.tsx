"use client";

import React, { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { useTranslations, useLocale } from "next-intl";

import { Button } from "@workspace/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";
import { Badge } from "@workspace/ui/components/badge";
import { Progress } from "@workspace/ui/components/progress";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { TextInput } from "@workspace/ui/components/inputs/text-input";
import { SelectInput } from "@workspace/ui/components/inputs/select-input";

import {
  LogOut,
  Edit,
  Trash2,
  Building,
  Star,
  Copy,
  Check,
  Award,
  Package,
  LogIn,
} from "lucide-react";

import {
  profileFormSchema,
  addressFormSchema,
  securityFormSchema,
  addressFormDefaults,
  securityFormDefaults,
  type ProfileFormData,
  type AddressFormData,
  type SecurityFormData,
} from "./profile.dto";

import {
  updateUserProfile,
  createAddress,
  updateAddress,
  deleteAddress,
  //   updatePassword,
  generateUserReferralCode,
  applyReferralCode,
  updateGuestProfile,
} from "./profile.server";

import {
  profileTabs,
  countryOptions,
  twoFactorMethodOptions,
  formatUserName,
  calculateProfileCompletion,
  languageOptions,
  getAddressTypeBadgeColor,
  getAddressTypeLabel,
  formatPhoneNumber,
  formatAddress,
} from "./profile.lib";

import type { UserAddress } from "./profile.types";
import { useServerMessage } from "@/hooks/use-server-message";
import { Input } from "@workspace/ui/components/input";
import { Switch } from "@workspace/ui/components/switch";
import { Select, SelectItem } from "@workspace/ui/components/select";
import { useQueryClient } from "@tanstack/react-query";
import { AvatarUploader } from "@/components/shared/avatar-uploader";
import { cn } from "@/lib/utils";
import type { User } from "@supabase/supabase-js";
import { signOutAction } from "@/actions/auth";
import type { ProfileDisplayUser } from "./profile-user.lib";
import { formatProfileEmail } from "./profile-user.lib";

export function ProfileSidebar({
  user,
  addresses,
  isGuest = false,
}: {
  user: ProfileDisplayUser | User | null;
  addresses: any[];
  isGuest?: boolean;
}) {
  const t = useTranslations("profile");
  const tWallet = useTranslations("wallet");
  const tAffiliate = useTranslations("affiliate");
  const pathname = usePathname();
  const { percentage, missingFields } = calculateProfileCompletion(
    user,
    addresses as UserAddress[]
  );

  const displayEmail = user?.email
    ? formatProfileEmail(user.email) || t("guestAccount")
    : isGuest
      ? t("guestAccount")
      : "";

  // Check if user is verified (Supabase auth user structure)
  const isVerified = !isGuest && (user?.user_metadata as Record<string, unknown>)?.email_verified ? true : false;

  return (
    <div className="space-y-6">
      {/* Profile Card */}
      <Card>
        <CardContent>
          <div className="flex items-center space-x-4 mb-4">
            <AvatarUploader
              user={user}
              size="xl"
              className="h-16 w-16"
              showEditIcon={!isGuest}
            />
            <div className="flex-1">
              <div className="flex items-center space-x-2">
                <h3 className="font-semibold text-sm flex items-center gap-1">
                  {formatUserName(user)}

                  {isGuest && (
                    <Badge variant="secondary" className="text-xs">
                      {t("guestBadge")}
                    </Badge>
                  )}

                  {isVerified && (
                    <span title={t("verified")}>
                      {/* Blue star icon for verified */}
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-4 w-4 text-blue-500"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path d="M10 2.5l2.39 4.84 5.34.78-3.87 3.77.91 5.32L10 14.27l-4.77 2.51.91-5.32-3.87-3.77 5.34-.78L10 2.5z" />
                      </svg>
                    </span>
                  )}
                </h3>
              </div>
              {displayEmail ? (
                <p className="text-xs text-muted-foreground">{displayEmail}</p>
              ) : isGuest ? (
                <p className="text-xs text-muted-foreground">{t("guestAccount")}</p>
              ) : null}
            </div>
          </div>

          {/* Profile Completion */}
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>{t("profileCompletion")}</span>
              <span>{percentage}%</span>
            </div>
            <Progress value={percentage} className="h-2" />
            {missingFields.length > 0 ? (
              <p className="text-xs text-muted-foreground">
                {t("toCompleteYourProfile")}{" "}
                {missingFields
                  .map((field) => {
                    // Optionally, you can map field keys to more user-friendly labels here
                    switch (field) {
                      case "fullName":
                        return t("fullName");
                      case "lastName":
                        return t("lastName");
                      case "phone":
                        return t("phoneNumber");
                      case "email":
                        return t("email");
                      case "address":
                        return t("address");
                      case "avatar":
                        return t("profilePicture");
                      // Add more mappings as needed
                      default:
                        // Capitalize first letter
                        return field.charAt(0).toUpperCase() + field.slice(1);
                    }
                  })
                  .join(", ")}
              </p>
            ) : (
              <p className="text-xs text-green-600">{t("yourProfileIs100")}</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Navigation */}
      <Card className="overflow-hidden py-1">
        <CardContent className="p-2">
          <nav className="space-y-1">
            {profileTabs.map((tab) => {
              const isActive =
                pathname === tab.href ||
                (tab.id === "profile" && pathname === "/profile");

              const getTabLabel = () => {
                switch (tab.id) {
                  case "profile":
                    return t("myProfile");
                  case "orders":
                    return t("orders");
                  case "wallet":
                    return tWallet("wallet");
                  case "affiliate":
                    return tAffiliate("navLabel");
                  case "addresses":
                    return t("addresses");
                  case "wishlist":
                    return t("myWishlist");
                  default:
                    return tab.label;
                }
              };

              return (
                <Link
                  key={tab.id}
                  href={tab.href}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200 ease-in-out",
                    "hover:translate-x-0.5",
                    isActive
                      ? "bg-gradient-to-r from-primary/10 to-primary/5 text-primary shadow-sm"
                      : "text-muted-foreground hover:text-accent-foreground dark:hover:text-foreground"
                  )}
                >
                  {/* Active indicator bar */}
                  {isActive && (
                    <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary" />
                  )}

                  {/* Icon with subtle animation */}
                  <tab.icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-all duration-200",
                      isActive
                        ? "text-primary scale-110"
                        : "text-muted-foreground group-hover:text-foreground group-hover:scale-105"
                    )}
                  />

                  {/* Label */}
                  <span className="flex-1">{getTabLabel()}</span>

                  {/* Active indicator dot */}
                  {isActive && (
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  )}
                </Link>
              );
            })}

            {/* Divider */}
            <div className="my-2 h-px bg-border" />

            {isGuest ? (
              <Link
                href="/auth?redirect=/profile"
                className={cn(
                  "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200 ease-in-out",
                  "text-primary hover:bg-primary/5 hover:translate-x-0.5"
                )}
              >
                <LogIn className="h-4 w-4 shrink-0" />
                <span>{t("signInToSaveAccount")}</span>
              </Link>
            ) : (
              /* Sign Out */
              <form action={signOutAction}>
                <Button
                  type="submit"
                  variant="ghost"
                  className={cn(
                    "group relative w-full justify-start gap-3 rounded-lg px-3 py-2.5 text-sm font-medium",
                    "text-red-600 transition-all duration-200 ease-in-out",
                    "hover:translate-x-0.5 hover:bg-red-50 hover:text-red-700",
                    "dark:text-red-400 dark:hover:bg-red-950/50 dark:hover:text-red-300",
                    "disabled:opacity-50 disabled:cursor-not-allowed"
                  )}
                >
                  <LogOut
                    className={cn("h-4 w-4 shrink-0 transition-all duration-200")}
                  />
                  <span>{t("signOut")}</span>
                </Button>
              </form>
            )}
          </nav>
        </CardContent>
      </Card>
    </div>
  );
}

export function GuestAccountBanner({ orderCount }: { orderCount: number }) {
  const t = useTranslations("profile");

  return (
    <Card className="border-amber-200 bg-amber-50/60 dark:border-amber-900 dark:bg-amber-950/20">
      <CardContent className="p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="font-medium text-amber-900 dark:text-amber-100">
              {t("guestAccountTitle")}
            </p>
            <p className="text-sm text-amber-800/90 dark:text-amber-200/90">
              {t("guestAccountDescription")}
            </p>
          </div>
          <Button asChild variant="outline" className="shrink-0">
            <Link href="/auth?redirect=/profile">{t("signInToSaveAccount")}</Link>
          </Button>
        </div>
        {orderCount > 0 && (
          <p className="mt-3 text-sm text-amber-800/90 dark:text-amber-200/90">
            {t("guestLinkedOrdersHint", { count: orderCount })}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export function GuestOrdersCard({ orderCount }: { orderCount: number }) {
  const t = useTranslations("profile");

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="rounded-full bg-primary/10 p-3">
              <Package className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h3 className="text-lg font-semibold">{t("guestOrdersTitle")}</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {orderCount > 0
                  ? t("guestOrdersDescription", { count: orderCount })
                  : t("guestOrdersEmptyDescription")}
              </p>
            </div>
          </div>
          <Button asChild variant="secondary">
            <Link href="/profile/orders">{t("viewMyOrders")}</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// User Points Card Component
export function UserPointsCard({
  totalPoints,
}: {
  totalPoints: number | null;
}) {
  const t = useTranslations("profile");
  const points = totalPoints ?? 0;

  return (
    <Card className="border-2 border-primary/20 bg-linear-to-br from-primary/5 via-primary/10 to-primary/5">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="rounded-full bg-primary/10 p-4">
              <Award className="h-8 w-8 text-primary" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-muted-foreground">
                {t("totalPoints")}
              </h3>
              <p className="text-4xl font-bold text-primary">
                {points.toLocaleString()}
              </p>
            </div>
          </div>
          <div className="text-right">
            {/* <p className="text-sm text-muted-foreground">
              Earn points with every purchase and activity
            </p> */}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Profile Form Component
interface ProfileFormProps {}

export function ProfileForm({
  user,
  referredBy,
  isGuest = false,
}: {
  user: ProfileDisplayUser | User | null;
  referredBy?: string | null;
  isGuest?: boolean;
}) {
  const t = useTranslations("profile");
  const tCommon = useTranslations("common");
  const tAuth = useTranslations("auth");
  const tToast = useTranslations("toast");
  const queryClient = useQueryClient();
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const locale = useLocale();
  const say = useServerMessage();

  // Function to switch locale (same as LanguageSwitcher)
  const switchLocale = (newLocale: string) => {
    const oneYear = 60 * 60 * 24 * 365;
    document.cookie = `locale=${newLocale}; path=/; max-age=${oneYear};`;
    router.refresh();
  };

  // Extract user data with proper fallbacks for Supabase auth user structure
  const getUserData = () => {
    if (!user)
      return {
        fullName: "",
        phone: "",
        timezone: "Africa/Cairo",
        preferredLanguage: locale, // Use current locale instead of hardcoded "en"
        defaultCurrency: "EGP",
        receiveMarketingEmails: true,
      };

    // Handle Supabase auth user structure (primary structure)
    if (user.user_metadata) {
      const metadata = user.user_metadata;
      // Support multiple OAuth provider formats
      const md = metadata as Record<string, unknown>;
      const fullName =
        (md.fullName as string) ||
        (md.full_name as string) ||
        (md.name as string) ||
        ((md.firstName && md.lastName)
          ? `${md.firstName} ${md.lastName}`
          : "") ||
        "";

      return {
        fullName,
        phone: user.phone || (metadata.phone as string) || "",
        timezone: (md.timezone as string) || "Africa/Cairo",
        preferredLanguage: metadata.preferredLanguage || locale, // Use current locale as fallback
        defaultCurrency: metadata.defaultCurrency || "EGP",
        receiveMarketingEmails: metadata.receiveMarketingEmails ?? true,
      };
    }

    // Handle database user structure (fallback) - cast to any to avoid type errors
    const dbUser = user as any;
    return {
      fullName: dbUser.fullName || "",
      phone: dbUser.phone || "",
      timezone: dbUser.timezone || "Africa/Cairo",
      preferredLanguage: dbUser.preferredLanguage || locale, // Use current locale as fallback
      defaultCurrency: dbUser.defaultCurrency || "EGP",
      receiveMarketingEmails: dbUser.receiveMarketingEmails ?? true,
    };
  };

  const userData = getUserData();

  // Setup form with react-hook-form (always call hooks at the top)
  const form = useForm<ProfileFormData>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: userData,
  });

  // Update form values when user data changes
  React.useEffect(() => {
    if (user) {
      const newUserData = getUserData();
      form.reset(newUserData);
    }
  }, [user, form, locale]);

  // Return loading state if no user data (after all hooks are called)
  if (!user) {
    return (
      <Card>
        <CardHeader>
          <div className="animate-pulse">
            <div className="h-6 bg-foreground/10 rounded w-48 mb-2"></div>
            <div className="h-4 bg-foreground/10 rounded w-64"></div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="h-10 bg-foreground/10 rounded"></div>
              <div className="h-10 bg-foreground/10 rounded"></div>
            </div>
            <div className="h-10 bg-foreground/10 rounded"></div>
            <div className="h-10 bg-foreground/10 rounded"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Handle form submission with useTransition
  const handleSubmit = (data: ProfileFormData) => {
    startTransition(async () => {
      try {
        const result = isGuest
          ? await updateGuestProfile(data)
          : await updateUserProfile(data);

        if (result.success) {
          toast.success(tToast("profileUpdatedSuccessfully"));

          if (!isGuest) {
            // Invalidate user queries to refresh data
            await queryClient.invalidateQueries({
              queryKey: ["user"],
              refetchType: "active",
            });
          }

          router.refresh();

          // Update form with new data
          const newUserData = getUserData();
          form.reset(newUserData);
        } else {
          toast.error(say(result.message, tAuth("somethingWentWrong")));

          // Set server-side field errors
          if (result.errors) {
            Object.entries(result.errors).forEach(([field, messages]) => {
              form.setError(field as keyof ProfileFormData, {
                type: "server",
                message: messages[0], // Show first error message
              });
            });
          }
        }
      } catch (error) {
        console.error("Form submission error:", error);
        toast.error(tAuth("somethingWentWrong"));
      }
    });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("personalInformation")}</CardTitle>
          <CardDescription>
            {isGuest ? t("guestUpdatePersonalDetails") : t("updatePersonalDetails")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handleSubmit)}
              className="space-y-6"
            >
              <TextInput
                form={form}
                label={t("fullName")}
                placeholder={t("enterFullName")}
                name="fullName"
              />

              <TextInput
                label={t("phoneNumber")}
                placeholder={t("enterPhoneNumber")}
                name="phone"
                form={form}
              />
              {/* <FormField
                  control={form.control}
                  name="timezone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("timezone")}</FormLabel>
                      <FormControl>
                        <SelectInput
                          placeholder={t("selectYourTimezone")}
                          options={timezoneOptions}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                /> */}

              <FormField
                control={form.control}
                name="preferredLanguage"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("language")}</FormLabel>
                    <FormControl>
                      <SelectInput
                        placeholder={t("selectYourLanguage")}
                        options={languageOptions}
                        {...field}
                        onChange={(value) => {
                          // Immediately switch locale when language changes
                          if (value && value !== locale) {
                            switchLocale(value);
                          }
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="receiveMarketingEmails"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">
                        {t("marketingEmails")}
                      </FormLabel>
                      <FormDescription>
                        {t("receiveMarketingEmailsDescription")}
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <Button
                type="submit"
                disabled={isPending}
                className="w-full md:w-auto"
              >
                {isPending ? t("updating") : t("updateProfile")}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      {/* Referral Section - authenticated users only */}
      {!isGuest && <ReferralSection user={user} referredBy={referredBy} />}
    </div>
  );
}

// Referral Section Component
export function ReferralSection({
  user,
  referredBy,
}: {
  user: User | ProfileDisplayUser | null;
  referredBy?: string | null;
}) {
  const t = useTranslations("profile");
  const tCommon = useTranslations("common");
  const tAuth = useTranslations("auth");
  const tToast = useTranslations("toast");
  const say = useServerMessage();
  const queryClient = useQueryClient();
  const [isGenerating, setIsGenerating] = useState(false);
  const [isApplying, startApplyTransition] = useTransition();
  const [showInput, setShowInput] = useState(false);
  const [referralCode, setReferralCode] = useState("");
  const [copied, setCopied] = useState(false);

  const currentReferralCode = user?.user_metadata?.referral_code || null;
  const hasReferralCode = !!currentReferralCode;
  const hasAppliedCode = !!referredBy;

  const handleGenerateReferralCode = async () => {
    setIsGenerating(true);
    try {
      const result = await generateUserReferralCode();

      if (result.success) {
        toast.success(
          say(result.message, tToast("referralCodeGeneratedSuccessfully"))
        );
        if (result.data?.referralCode) {
          setReferralCode(result.data.referralCode);
        }

        // Invalidate user queries to refresh data
        await queryClient.invalidateQueries({
          queryKey: ["user"],
          refetchType: "active",
        });

        // Refresh the page to get updated user data
        window.location.reload();
      } else {
        toast.error(say(result.message, t("failedToGenerateReferralCode")));
      }
    } catch (error) {
      console.error("Generate referral code error:", error);
      toast.error(tAuth("somethingWentWrong"));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleApplyReferralCode = (code: string) => {
    if (!code.trim()) {
      toast.error(t("pleaseEnterReferralCode"));
      return;
    }

    startApplyTransition(async () => {
      try {
        const result = await applyReferralCode(code);

        if (result.success) {
          toast.success(say(result.message, t("referralCodeApplied")));
          setShowInput(false);
          setReferralCode("");

          // Invalidate user queries to refresh data
          await queryClient.invalidateQueries({
            queryKey: ["user"],
            refetchType: "active",
          });

          // Refresh the page to get updated user data
          window.location.reload();
        } else {
          toast.error(say(result.message, t("failedToApplyReferralCode")));
        }
      } catch (error) {
        console.error("Apply referral code error:", error);
        toast.error(tAuth("somethingWentWrong"));
      }
    });
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success(t("referralCodeCopied"));
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast.error(t("failedToCopyCode"));
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("referralProgram")}</CardTitle>
        <CardDescription>{t("referFriendsDescription")}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col md:flex-row gap-4">
          {/* Refer a Friend Box */}
          <div className="flex-1 rounded-xl border p-4 space-y-3">
            <div>
              <h4 className="font-medium mb-1">{t("referAFriend")}</h4>
              <p className="text-sm text-muted-foreground">
                {t("generateReferralCodeDescription")}
              </p>
            </div>

            {!hasReferralCode ? (
              <Button
                onClick={handleGenerateReferralCode}
                disabled={isGenerating}
                variant="default"
                className="w-full"
              >
                {isGenerating ? t("generating") : t("generateCode")}
              </Button>
            ) : (
              currentReferralCode && (
                <div className="flex items-center gap-2 p-3 py-1 bg-muted rounded-lg">
                  <code className="flex-1 font-mono text-sm font-semibold">
                    {currentReferralCode}
                  </code>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleCopyCode(currentReferralCode)}
                    className="shrink-0"
                  >
                    {copied ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </Button>
                </div>
              )
            )}
          </div>

          {/* Got a Referral Code Box */}
          <div className="flex-1 rounded-xl border p-4 space-y-3">
            <div>
              <h4 className="font-medium mb-1">{t("gotReferralCode")}</h4>
              <p className="text-sm text-muted-foreground">
                {t("enterFriendReferralCode")}
              </p>
            </div>

            {hasAppliedCode ? (
              <p className="text-sm text-muted-foreground">
                {t("youHaveAlreadyApplied")}
              </p>
            ) : !showInput ? (
              <Button
                onClick={() => setShowInput(true)}
                variant="default"
                disabled={isApplying}
                className="w-full"
              >
                {t("enterCode")}
              </Button>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const formData = new FormData(e.currentTarget);
                  const code = formData.get("referralCode") as string;
                  handleApplyReferralCode(code);
                }}
                className="space-y-2"
              >
                <Input
                  name="referralCode"
                  placeholder={t("enterReferralCode")}
                  className="w-full"
                  maxLength={20}
                  disabled={isApplying}
                  value={referralCode}
                  onChange={(e) =>
                    setReferralCode(e.target.value.toUpperCase())
                  }
                />
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setShowInput(false);
                      setReferralCode("");
                    }}
                    className="flex-1"
                    disabled={isApplying}
                  >
                    {tCommon("cancel")}
                  </Button>
                  <Button
                    type="submit"
                    disabled={isApplying || !referralCode.trim()}
                    className="flex-1"
                  >
                    {isApplying ? t("applying") : t("apply")}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Address Card Component
interface AddressCardProps {
  address: UserAddress;
  onEdit: (address: UserAddress) => void;
  onDelete: (addressId: string) => void;
}

export function AddressCard({ address, onEdit, onDelete }: AddressCardProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const tToast = useTranslations("toast");
  const tAddresses = useTranslations("addresses");

  const handleDelete = async () => {
    if (!confirm(tAddresses("confirmDeleteAddress"))) return;

    setIsDeleting(true);
    try {
      const result = await deleteAddress(address.id);
      if (result.success) {
        toast.success(tAddresses("addressDeleted"));
      } else {
        toast.error(tAddresses("failedToDeleteAddress"));
      }
    } catch (error) {
      toast.error(tToast("failedToDeleteAddress"));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Card
      className={`relative ${address.isDefault ? "ring-2 ring-primary" : ""}`}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <Badge
                variant="secondary"
                className={getAddressTypeBadgeColor(address.addressType)}
              >
                {getAddressTypeLabel(address.addressType)}
              </Badge>
              {address.isDefault && (
                <Badge variant="default">
                  <Star className="h-3 w-3 mr-1" />
                  Default
                </Badge>
              )}
              {address.isBusinessAddress && (
                <Badge variant="outline">
                  <Building className="h-3 w-3 mr-1" />
                  Business
                </Badge>
              )}
            </div>

            <h4 className="font-semibold">{address.fullName}</h4>
            <p className="text-sm text-muted-foreground">
              {formatPhoneNumber(address.phone)}
            </p>

            {address.company && (
              <p className="text-sm text-muted-foreground">{address.company}</p>
            )}

            <p className="text-sm mt-2">{formatAddress(address)}</p>

            {address.deliveryInstructions && (
              <p className="text-xs text-muted-foreground mt-2">
                Instructions: {address.deliveryInstructions}
              </p>
            )}
          </div>

          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => onEdit(address)}>
              <Edit className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDelete}
              disabled={isDeleting}
              className="text-red-500 hover:text-red-600"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Address Form Component
interface AddressFormProps {
  address?: UserAddress;
  onSuccess: () => void;
  onCancel: () => void;
}

export function AddressForm({
  address,
  onSuccess,
  onCancel,
}: AddressFormProps) {
  const t = useTranslations("addresses");
  const tProfile = useTranslations("profile");
  const tToast = useTranslations("toast");
  const [isPending, startTransition] = useTransition();
  const isEditing = !!address;

  const form = useForm<AddressFormData>({
    resolver: zodResolver(addressFormSchema),
    defaultValues: isEditing
      ? {
          addressType: address.addressType,
          fullName: address.fullName,
          phone: address.phone,
          company: address.company || "",
          addressLine1: address.addressLine1,
          addressLine2: address.addressLine2 || "",
          city: address.city,
          state: address.state,
          postalCode: address.postalCode,
          country: address.country,
          isDefault: address.isDefault,
          isBusinessAddress: address.isBusinessAddress,
          deliveryInstructions: address.deliveryInstructions || "",
          accessCode: address.accessCode || "",
        }
      : addressFormDefaults,
  });

  const handleSubmit = (data: AddressFormData) => {
    startTransition(async () => {
      try {
        const result = isEditing
          ? await updateAddress(address.id, data)
          : await createAddress(data);

        if (result.success) {
          toast.success(
            isEditing ? t("addressUpdated") : t("addressAdded")
          );
          onSuccess();
        } else {
          toast.error(t("failedToSaveAddress"));

          if (result.errors) {
            Object.entries(result.errors).forEach(([field, messages]) => {
              form.setError(field as keyof AddressFormData, {
                type: "server",
                message: messages[0],
              });
            });
          }
        }
      } catch (error) {
        toast.error(tToast("unexpectedError"));
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{isEditing ? "Edit Address" : "Add New Address"}</CardTitle>
        <CardDescription>
          {isEditing
            ? "Update your address information"
            : "Add a new shipping or billing address"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="space-y-6"
          >
            <FormField
              control={form.control}
              name="addressType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tProfile("addressType")}</FormLabel>
                  <FormControl>
                    <SelectInput
                      placeholder={tProfile("selectAddressType")}
                      options={[
                        {
                          value: "billing",
                          label: tProfile("addressTypeBilling"),
                        },
                        {
                          value: "shipping",
                          label: tProfile("addressTypeShipping"),
                        },
                        { value: "both", label: tProfile("addressTypeBoth") },
                      ]}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <TextInput
                placeholder={t("enterFullName")}
                name="fullName"
                form={form}
              />

              <TextInput
                placeholder={t("enterPhoneNumber")}
                name="phone"
                form={form}
              />
            </div>

            <TextInput
              placeholder={t("enterCompanyName")}
              name="company"
              form={form}
            />

            <TextInput
              placeholder={t("addressLine1Placeholder")}
              name="addressLine1"
              form={form}
            />

            <TextInput
              placeholder={t("buildingFloorPlaceholder")}
              name="addressLine2"
              form={form}
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <TextInput placeholder={t("enterCity")} name="city" form={form} />

              <TextInput
                placeholder={t("enterStateProvince")}
                name="state"
                form={form}
              />

              <TextInput
                placeholder={t("enterPostalCode")}
                name="postalCode"
                form={form}
              />
            </div>

            <FormField
              control={form.control}
              name="country"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("country")}</FormLabel>
                  <FormControl>
                    <SelectInput
                      placeholder={t("selectCountry")}
                      options={countryOptions}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <TextInput
              placeholder={t("specialInstructionsPlaceholder")}
              name="deliveryInstructions"
              form={form}
            />

            <TextInput
              placeholder={t("specialInstructionsPlaceholder")}
              name="accessCode"
              form={form}
            />

            <div className="flex flex-col gap-4">
              <FormField
                control={form.control}
                name="isDefault"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel>{tProfile("defaultAddress")}</FormLabel>
                      <FormDescription>
                        {tProfile("defaultAddressDescription")}
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="isBusinessAddress"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel>{tProfile("businessAddress")}</FormLabel>
                      <FormDescription>
                        {tProfile("businessAddressDescription")}
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            <div className="flex gap-4">
              <Button type="submit" disabled={isPending}>
                {isPending
                  ? "Saving..."
                  : isEditing
                    ? "Update Address"
                    : "Add Address"}
              </Button>
              <Button type="button" variant="outline" onClick={onCancel}>
                Cancel
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

// Security Form Component

export function SecurityForm({ user }: { user: User | null }) {
  const t = useTranslations("profile");
  const [isPending, startTransition] = useTransition();

  // Extract security-related user data with proper fallbacks
  const getSecurityData = () => {
    if (!user)
      return {
        hasTwoFactorAuth: false,
        twoFactorMethod: "",
      };

    // Handle database user structure (new structure) - cast to any to avoid type errors
    const dbUser = user as any;
    return {
      hasTwoFactorAuth: dbUser.hasTwoFactorAuth || false,
      twoFactorMethod: dbUser.twoFactorMethod || "",
    };
  };

  const securityData = getSecurityData();

  const form = useForm<SecurityFormData>({
    resolver: zodResolver(securityFormSchema),
    defaultValues: {
      ...securityFormDefaults,
      hasTwoFactorAuth: securityData.hasTwoFactorAuth,
      twoFactorMethod: securityData.twoFactorMethod,
    },
  });

  const handleSubmit = (data: SecurityFormData) => {
    // startTransition(async () => {
    //   try {
    //     const result = await updatePassword(data);
    //     if (result.success) {
    //       toast.success(result.message);
    //       form.reset({
    //         ...securityFormDefaults,
    //         hasTwoFactorAuth: data.hasTwoFactorAuth,
    //         twoFactorMethod: data.twoFactorMethod,
    //       });
    //     } else {
    //       toast.error(result.message);
    //       if (result.errors) {
    //         Object.entries(result.errors).forEach(([field, messages]) => {
    //           form.setError(field as keyof SecurityFormData, {
    //             type: "server",
    //             message: messages[0],
    //           });
    //         });
    //       }
    //     }
    //   } catch (error) {
    //     toast.error("Something went wrong. Please try again.");
    //   }
    // });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("changePassword")}</CardTitle>
          <CardDescription>{t("changePasswordDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handleSubmit)}
              className="space-y-6"
            >
              <FormField
                control={form.control}
                name="currentPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("currentPassword")}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={t("enterCurrentPassword")}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="newPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("newPassword")}</FormLabel>
                    <FormControl>
                      <Input placeholder={t("enterNewPassword")} {...field} />
                    </FormControl>
                    <FormDescription>
                      {t("passwordRequirements")}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("confirmNewPassword")}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={t("confirmNewPasswordPlaceholder")}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button type="submit" disabled={isPending}>
                {isPending ? t("updating") : t("changePassword")}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("twoFactorAuth")}</CardTitle>
          <CardDescription>{t("twoFactorAuthDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <div className="space-y-6">
              <FormField
                control={form.control}
                name="hasTwoFactorAuth"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel>{t("enableTwoFactorAuth")}</FormLabel>
                      <FormDescription>
                        {t("enableTwoFactorAuthDescription")}
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              {form.watch("hasTwoFactorAuth") && (
                <FormField
                  control={form.control}
                  name="twoFactorMethod"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("authenticationMethod")}</FormLabel>
                      <FormControl>
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                        >
                          {twoFactorMethodOptions.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {t(option.labelKey)}
                            </SelectItem>
                          ))}
                        </Select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </div>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
