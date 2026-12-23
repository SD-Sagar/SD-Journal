export default function DashboardLoading() {
  return (
    <div className="flex flex-1 flex-col gap-4 p-4 sm:p-6 lg:p-8 animate-pulse">
      <div className="h-8 w-48 rounded-lg bg-muted/70" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="h-32 rounded-xl bg-muted/50" />
        <div className="h-32 rounded-xl bg-muted/50" />
        <div className="h-32 rounded-xl bg-muted/50" />
      </div>
      <div className="h-64 rounded-xl bg-muted/40" />
    </div>
  );
}
