"use client";

import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { ProductTabs } from "./product-tabs";
import type { Product } from "./product-page.types";

interface ProductTabsWrapperProps {
  product: Product;
}

export const ProductTabsWrapper = ({ product }: ProductTabsWrapperProps) => {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    // Loaded after the page shows: the Supabase client is ~45 KB of script.
    import("@/supabase/client")
      .then(({ createClient }) => createClient().auth.getUser())
      .then(({ data }) => setUser(data.user ?? null))
      .catch((error) => console.error("Failed to load the shopper's session:", error));
  }, []);

  return <ProductTabs product={product} user={user} />;
};
