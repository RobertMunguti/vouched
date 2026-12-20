import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";

type SkeletonVariant = "home" | "directory" | "listing" | "dashboard" | "auth";

export function useMockDataLoading() {
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), 240);
    return () => clearTimeout(timer);
  }, []);

  return isLoading;
}

function ListingCards() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2].map((item) => (
        <div key={item} className="space-y-4 rounded-lg border bg-card p-5">
          <div className="flex justify-between gap-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3 w-20" />
          </div>
          <Skeleton className="h-6 w-4/5" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
          <div className="flex gap-2">
            <Skeleton className="h-6 w-20" />
            <Skeleton className="h-6 w-16" />
          </div>
          <Skeleton className="h-10 w-full" />
        </div>
      ))}
    </div>
  );
}

export function MockDataSkeleton({ variant }: { variant: SkeletonVariant }) {
  const label = {
    home: "the home page",
    directory: "the directory",
    listing: "the professional profile",
    dashboard: "your dashboard",
    auth: "the account form",
  }[variant];

  return (
    <div role="status" aria-busy="true" aria-label={`Loading ${label}`} className="space-y-8 py-10">
      <div aria-hidden="true" className="space-y-8">
        {variant === "home" && (
          <>
            <div className="grid gap-10 md:grid-cols-[1.3fr_1fr]">
              <div className="space-y-4">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-14 w-4/5" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="mt-4 h-10 w-48" />
              </div>
              <div className="space-y-5 rounded-lg border bg-card p-6">
                {[0, 1, 2].map((item) => (
                  <div key={item} className="flex gap-4">
                    <Skeleton className="size-10 shrink-0 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-2/3" />
                      <Skeleton className="h-3 w-full" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <ListingCards />
          </>
        )}
        {variant === "directory" && (
          <>
            <div className="space-y-3">
              <Skeleton className="h-10 w-48" />
              <Skeleton className="h-4 w-56" />
            </div>
            <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-36" />
              <Skeleton className="h-10 w-32" />
            </div>
            <ListingCards />
          </>
        )}
        {variant === "listing" && (
          <div className="mx-auto max-w-3xl space-y-6">
            <Skeleton className="h-4 w-24" />
            <div className="space-y-5 rounded-lg border bg-card p-6 sm:p-10">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-10 w-4/5" />
              <Skeleton className="h-4 w-52" />
              <Skeleton className="h-24 w-full" />
              <div className="flex gap-2">
                <Skeleton className="h-6 w-24" />
                <Skeleton className="h-6 w-20" />
              </div>
              <Skeleton className="h-20 w-full" />
            </div>
          </div>
        )}
        {variant === "dashboard" && (
          <>
            <Skeleton className="h-10 w-56" />
            <div className="grid gap-5 md:grid-cols-2">
              {[0, 1].map((item) => (
                <div key={item} className="space-y-4 rounded-lg border bg-card p-6">
                  <Skeleton className="h-6 w-40" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-10 w-36" />
                </div>
              ))}
            </div>
          </>
        )}
        {variant === "auth" && (
          <div className="mx-auto max-w-md space-y-5 rounded-lg border bg-card p-6 sm:p-8">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-4 w-4/5" />
            {[0, 1, 2].map((item) => (
              <div key={item} className="space-y-2">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-10 w-full" />
              </div>
            ))}
            <Skeleton className="h-10 w-full" />
          </div>
        )}
      </div>
      <span className="sr-only">Loading {label}</span>
    </div>
  );
}