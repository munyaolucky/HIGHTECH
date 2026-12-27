import React, { useEffect, useState } from "react";
import { COLLEGE_INFO } from "../../data/college";
import CampusDirections from "../../components/campus/CampusDirections";
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  Send,
  CheckCircle2,
  AlertTriangle,
  Loader2,
} from "lucide-react";

interface LiveCampus {
  id: string;
  name: string;
  address: string;
  phone: string;
  isMain?: boolean;
}

export default function Contact() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [department, setDepartment] = useState("Admissions Office");
  const [message, setMessage] = useState("");
  const [consentGiven, setConsentGiven] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [campuses, setCampuses] = useState<LiveCampus[]>([]);

  useEffect(() => {
    let active = true;
    fetch("/api/public/overview")
      .then((res) => res.json())
      .then((json) => {
        if (active && json?.success && Array.isArray(json?.data?.campuses)) {
          setCampuses(json.data.campuses);
        }
      })
      .catch(() => {
        // Fallback to institutional directory constants only on network unavailability
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!consentGiven) {
      setErrorMsg("Please accept the data protection consent notice before submitting.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/public/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          targetDepartment: department,
          programmeInterest: department,
          preferredCampus: campuses[0]?.name || COLLEGE_INFO.campuses[0].name,
          message: message.trim(),
          consentGiven,
          honeypot,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setErrorMsg(json?.error || "Unable to submit your enquiry. Please check your details.");
        return;
      }

      setSubmittedRef(json.data?.reference || "Logged");
      setName("");
      setEmail("");
      setPhone("");
      setMessage("");
      setConsentGiven(false);
    } catch {
      setErrorMsg("Network error submitting enquiry. Please retry shortly.");
    } finally {
      setSubmitting(false);
    }
  };

  const displayCampuses: LiveCampus[] =
    campuses.length > 0
      ? campuses
      : COLLEGE_INFO.campuses.map((c, idx) => ({
          id: `fallback-campus-${idx}`,
          name: c.name,
          address: c.address,
          phone: c.phone,
          isMain: idx === 0,
        }));

  const regionalCampuses = displayCampuses.slice(1);

  return (
    <div className="space-y-16 pb-16">
      {/* Header Banner */}
      <div className="bg-[#0f274a] text-white py-12 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 bg-blue-900/60 border border-blue-700/60 text-blue-200 px-3 py-1 rounded-full text-xs font-semibold">
            <MapPin className="w-3.5 h-3.5 text-amber-300" />
            <span>Multi-Campus Network Across Kenya</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Contact HI-TECH College
          </h1>
          <p className="text-slate-300 text-sm max-w-2xl leading-relaxed">
            Have questions about admissions, academic certificates, fee payments, or campus tours? Get in touch with our admissions counsellors and administrative team.
          </p>
        </div>
      </div>

      {/* Main Grid: Form & Contact Info */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Enquiry Form */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Send an Enquiry / Request Callback
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Every enquiry is logged directly into Reception &amp; Admissions desks with a live tracking reference.
              </p>
            </div>

            {submittedRef ? (
              <div className="p-6 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto" />
                <h4 className="font-bold text-sm text-emerald-900 dark:text-emerald-200">
                  Enquiry Logged — Reference{" "}
                  <span className="font-mono tabular-nums">{submittedRef}</span>
                </h4>
                <p className="text-xs text-emerald-700 dark:text-emerald-300">
                  Your message has been routed to the <strong>{department}</strong> desk in the institutional portal.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmittedRef(null)}
                  className="mt-3 text-xs font-bold text-emerald-800 dark:text-emerald-300 underline cursor-pointer"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                {errorMsg && (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 font-semibold">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="hidden" aria-hidden="true">
                  <input
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contact-name" className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Your Full Name *</label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Full legal name"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label htmlFor="contact-email" className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Email Address *</label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contact-phone" className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Phone Number *</label>
                    <input
                      id="contact-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+254..."
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label htmlFor="contact-department" className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Target Department *</label>
                    <select
                      id="contact-department"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    >
                      <option value="Admissions Office">Admissions &amp; Enrolment</option>
                      <option value="School of Computing">School of Computing &amp; IT</option>
                      <option value="School of Business">School of Business Studies</option>
                      <option value="Finance & Fees">Finance &amp; Fee Enquiries</option>
                      <option value="Academic Registrar">Registrar &amp; Transcripts</option>
                      <option value="Student Support Desk">Student Portal &amp; IT Support</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-message" className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Your Message or Enquiry *</label>
                  <textarea
                    id="contact-message"
                    rows={4}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Describe your enquiry (course fees, intake dates, transcripts, or campus visits)..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <label className="flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={consentGiven}
                    onChange={(e) => setConsentGiven(e.target.checked)}
                    className="mt-0.5 accent-[#153b70]"
                  />
                  <span>
                    I consent to HI-TECH College processing my enquiry details in accordance with the Kenya Data Protection Act, 2019 (ODPC).
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-[#153b70] hover:bg-[#0f274a] disabled:opacity-60 text-white px-6 py-3 rounded-lg font-bold text-xs transition inline-flex items-center gap-2 shadow-sm cursor-pointer whitespace-nowrap shrink-0"
                >
                  {submitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>{submitting ? "Submitting..." : "Send Message"}</span>
                </button>
              </form>
            )}
          </div>

          {/* Contact Details & Campuses */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-[#0f274a] text-white p-6 rounded-2xl space-y-4">
              <h3 className="font-bold text-base text-white">Central Institutional Contacts</h3>

              <div className="space-y-3 text-xs text-slate-300">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-white block">
                      {displayCampuses[0]?.name || "Main Campus Headquarters"}
                    </strong>
                    <span>
                      {displayCampuses[0]?.address ||
                        `${COLLEGE_INFO.headquarters.address}, ${COLLEGE_INFO.headquarters.city}`}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-white block">Admissions Helplines</strong>
                    <span className="font-mono tabular-nums">
                      {displayCampuses[0]?.phone || COLLEGE_INFO.contacts.admissionsPhone} /{" "}
                      {COLLEGE_INFO.contacts.mainPhone}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-white block">Official Email</strong>
                    <span>{COLLEGE_INFO.contacts.email}</span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-white block">Office Working Hours</strong>
                    <span>Monday - Friday: 7:30 AM - 6:00 PM</span>
                    <span className="block">Saturday: 8:00 AM - 2:00 PM</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Campus List Preview */}
            {regionalCampuses.length > 0 && (
              <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                <h4 className="font-bold text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-2">
                  Active Campuses
                </h4>
                {regionalCampuses.map((camp) => (
                  <div
                    key={camp.id}
                    className="space-y-0.5 pb-2 border-b border-slate-100 dark:border-slate-800 last:border-0 last:pb-0"
                  >
                    <span className="font-bold text-slate-900 dark:text-slate-100">{camp.name}</span>
                    <p className="text-slate-500 dark:text-slate-400 text-[11px]">{camp.address}</p>
                    <p className="text-blue-700 dark:text-blue-400 font-mono text-[11px] tabular-nums">
                      {camp.phone}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <CampusDirections title="Visit Kitengela Campus" />
      </div>
    </div>
  );
}
