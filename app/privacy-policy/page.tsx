"use client";

import React from "react";
import Link from "next/link";
import { siteData } from "@/lib/data";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import ArchitecturalReveal from "@/components/motion/ArchitecturalReveal";

export default function PrivacyPolicyPage() {
  const { brand } = siteData;

  return (
    <div className="bg-[#FBFBFD] text-[#1D1D1F] min-h-screen pb-24">
      <SubPageMotionHeader
        eyebrow="Official Website Policy"
        title="Privacy Policy"
        subtitle={`${brand.company_name} · rashirealestate.com · ${brand.rera_registration}`}
        backHref="/"
      />
      <div className="w-[100%] max-w-4xl mx-auto px-5 sm:px-8 pt-14 space-y-8">
        <ArchitecturalReveal>
          <article className="bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-7 sm:p-11 rounded-[24px] space-y-7 text-[0.9375rem] text-[#484B52] leading-relaxed shadow-[0_12px_32px_rgba(17,18,20,0.06)]">
            <section className="space-y-2.5">
              <h2 className="font-serif text-[1.5rem] font-normal text-[#1D1D1F]">
                Privacy Policy for {brand.company_name}
              </h2>
              <p>
                At {brand.company_name}, accessible from rashirealestate.com, one of our main priorities is the privacy of our visitors. This Privacy Policy document contains types of information that is collected and recorded by {brand.company_name} and how we use it.
              </p>
              <p>
                If you have additional questions or require more information about our Privacy Policy, do not hesitate to contact us at{" "}
                <a href={`mailto:${brand.contact.email}`} className="text-[#8D7147] underline underline-offset-4">
                  {brand.contact.email}
                </a>{" "}
                or +91 {brand.contact.phone_primary}.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-serif text-[1.375rem] font-normal text-[#1D1D1F]">
                Log Files
              </h2>
              <p>
                {brand.company_name} follows a standard procedure of using log files. These files log visitors when they visit websites. All hosting companies do this as part of hosting services&apos; analytics. The information collected by log files includes internet protocol (IP) addresses, browser type, Internet Service Provider (ISP), date and time stamp, referring/exit pages, and possibly the number of clicks. These are not linked to any information that is personally identifiable. The purpose of the information is for analyzing trends, administering the site, tracking users&apos; movement on the website, and gathering demographic information.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-serif text-[1.375rem] font-normal text-[#1D1D1F]">
                Cookies and Web Beacons
              </h2>
              <p>
                Like any other website, {brand.company_name} uses cookies. These cookies are used to store information including visitors&apos; preferences, and the pages on the website that the visitor accessed or visited. The information is used to optimize the users&apos; experience by customizing our web page content based on visitors&apos; browser type and other information.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-serif text-[1.375rem] font-normal text-[#1D1D1F]">
                Privacy Policies &amp; Third-Party Partners
              </h2>
              <p>
                Third-party ad servers or networks use technologies like cookies, JavaScript, or Web Beacons that are used in their respective advertisements and links that appear on {brand.company_name}, which are sent directly to users&apos; browser. {brand.company_name} has no access to or control over cookies that are used by third-party advertisers.
              </p>
              <p>
                {brand.company_name}&apos;s Privacy Policy does not apply to other advertisers or external websites. You can choose to disable cookies through your individual browser options.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-serif text-[1.375rem] font-normal text-[#1D1D1F]">
                Children&apos;s Information
              </h2>
              <p>
                Another part of our priority is adding protection for children while using the internet. We encourage parents and guardians to observe, participate in, and monitor and guide their online activity. {brand.company_name} does not knowingly collect any Personal Identifiable Information from children under the age of 13. If you believe that your child provided this kind of information on our website, please contact us immediately so we can promptly remove such information from our records.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-serif text-[1.375rem] font-normal text-[#1D1D1F]">
                Online Privacy Policy Only
              </h2>
              <p>
                This Privacy Policy applies only to our online activities and is valid for visitors to our website with regards to the information that they shared or collected in {brand.company_name}. This policy is not applicable to any information collected offline or via channels other than this website.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-serif text-[1.375rem] font-normal text-[#1D1D1F]">
                Consent &amp; Corporate Desk
              </h2>
              <p>
                By using our website, you hereby consent to our Privacy Policy and agree to our{" "}
                <Link href="/terms-and-conditions" className="text-[#8D7147] underline underline-offset-4">
                  Terms and Conditions
                </Link>
                .
              </p>
              <p className="text-[0.8125rem] font-mono text-[#6E542B] pt-2 border-t-[1px] border-[#1D1D1F]/10">
                {brand.company_name} · {brand.contact.address.full_address} · +91 {brand.contact.phone_primary}
              </p>
            </section>
          </article>
        </ArchitecturalReveal>
      </div>
    </div>
  );
}
