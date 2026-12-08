import { cn } from "@/lib/cn";

/**
 * Global Skeleton placeholder primitive and common preset skeletons.
 */
export function Skeleton({ className, ...props }) {
  return (
    <div
      aria-hidden="true"
      className={cn("bg-[#EAE6D8] animate-pulse rounded-xl", className)}
      {...props}
    />
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-[#EAE6D8] overflow-hidden animate-pulse">
      <div className="aspect-[4/5] w-full bg-[#EAE6D8]" />
      <div className="p-2.5 sm:p-3.5 space-y-2.5">
        <div className="h-3 w-16 bg-[#EAE6D8] rounded" />
        <div className="h-4 w-3/4 bg-[#EAE6D8] rounded" />
        <div className="h-4 w-1/3 bg-[#EAE6D8] rounded" />
      </div>
    </div>
  );
}

export function ProductDetailSkeleton() {
  return (
    <div className="min-h-screen bg-[#F7F5EC] py-10 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto animate-pulse">
      <div className="h-4 bg-[#EAE6D8] rounded w-40 mb-6" />
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 bg-white rounded-3xl border border-[#EAE6D8] p-6 sm:p-10">
        <div className="md:col-span-5 flex justify-center">
          <div className="w-full max-w-[340px] aspect-[4/5] bg-[#EAE6D8] rounded-2xl" />
        </div>
        <div className="md:col-span-7 space-y-4">
          <div className="h-4 bg-[#EAE6D8] rounded w-24" />
          <div className="h-8 bg-[#EAE6D8] rounded w-3/4" />
          <div className="h-6 bg-[#EAE6D8] rounded w-1/4" />
          <div className="h-24 bg-[#EAE6D8] rounded w-full" />
          <div className="h-12 bg-[#EAE6D8] rounded-xl w-full" />
        </div>
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-44 rounded-2xl" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
      </div>
    </div>
  );
}

export default Skeleton;
