export default function RouteLoadingSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading page content"
      className="w-[100vw] min-h-[82vh] bg-[#FBFBFD] text-[#1D1D1F] flex flex-col items-center justify-center px-[5%] py-[4rem]"
    >
      <div className="w-[100%] max-w-6xl space-y-6 animate-pulse">
        <div className="space-y-3 border-b-[1px] border-[#1D1D1F]/10 pb-6">
          <div className="h-3 w-[22%] rounded bg-[#B59461]/30" />
          <div className="h-9 w-[48%] rounded bg-[#0B0B0D]/10" />
          <div className="h-4 w-[65%] rounded bg-[#0B0B0D]/10" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
          {[0, 1, 2].map((card) => (
            <div
              key={card}
              className="rounded-[22px] border-[1px] border-[#1D1D1F]/10 bg-[#FFFFFF] p-6 space-y-4 shadow-[0_8px_24px_rgba(17,18,20,0.04)]"
            >
              <div className="w-[100%] h-[160px] rounded-[14px] bg-[#F5F5F7]" />
              <div className="h-4 w-[70%] rounded bg-[#0B0B0D]/10" />
              <div className="h-3 w-[90%] rounded bg-[#0B0B0D]/10" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
