"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function AdminAccessPage() {
  useEffect(() => {
    // Auto-redirect to one-click access on load
    const redirectToAdmin = async () => {
      try {
        const response = await fetch("/api/admin/one-click-access", {
          method: "GET",
          credentials: "include",
        });

        if (response.ok) {
          // Server will handle redirect in the API route
          // If we reach here, page rendered; just show the button
        } else if (response.status === 401) {
          window.location.href = "/superadmin/login";
        }
      } catch (err) {
        console.error("Admin access failed:", err);
      }
    };

    // Small delay to ensure session cookie is loaded
    const timer = setTimeout(redirectToAdmin, 500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-br from-[#111214] to-[#1D1D1F]">
      <div className="bg-[#FFFFFF] rounded-[24px] p-12 shadow-2xl max-w-md text-center space-y-6">
        <h1 className="text-[1.875rem] font-serif text-[#1D1D1F]">
          Rashi Admin Portal
        </h1>

        <p className="text-[0.9375rem] text-[#484B52]">
          Accessing your secure admin panel...
        </p>

        {/* Fallback if auto-redirect fails */}
        <Link
          href="/api/admin/one-click-access"
          className="inline-block px-6 py-3 bg-[#D4BE98] text-[#111214] font-semibold rounded-full hover:bg-[#E2CEAA] transition-colors"
        >
          Click Here to Access Admin
        </Link>

        <p className="text-[0.75rem] text-[#9CA3AF] mt-4">
          🔐 Your access link is unique, single-use, and expires in 2 minutes.
          <br />
          Cannot be shared or reused.
        </p>
      </div>
    </div>
  );
}
