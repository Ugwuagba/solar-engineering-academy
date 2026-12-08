"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Users,
  ChevronDown,
  CheckCircle,
  ExternalLink,
  BookOpen,
  MessageCircle
} from "lucide-react";
import { buildWhatsAppChatUrl } from "@/lib/whatsapp";

export interface EnrolledStudentData {
  id: string;
  name: string;
  email: string;
  whatsappNumber?: string | null;
  enrolledAt: string;
  status: string;
  progressPercent: number;
}

export interface PublishedCourseData {
  id: string;
  title: string;
  code: string;
  slug: string;
  level: string;
  price: number;
  status: string;
  instructorName: string;
  instructorEmail: string;
  enrollments: EnrolledStudentData[];
}

interface ActiveCoursesRosterProps {
  courses: PublishedCourseData[];
}

export default function ActiveCoursesRoster({ courses }: ActiveCoursesRosterProps) {
  const [openCourseIds, setOpenCourseIds] = useState<Record<string, boolean>>({});

  const toggleCourse = (id: string) => {
    setOpenCourseIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  if (courses.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-16 text-center">
        <div className="w-14 h-14 rounded-full bg-slate-100 border border-slate-200 text-slate-500 flex items-center justify-center mx-auto mb-4">
          <BookOpen className="w-7 h-7 text-slate-400" />
        </div>
        <h3 className="text-lg font-bold text-slate-900 mb-1">No active courses published yet</h3>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          Courses approved and published to the live academy catalog will appear here along with their enrolled student rosters.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
      {/* Container Header */}
      <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Active Published Courses &amp; Rosters</h2>
          <p className="text-xs text-slate-500">
            Inspect currently live courses and view the student roster for each active syllabus.
          </p>
        </div>
        <span className="text-xs font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-lg">
          {courses.length} {courses.length === 1 ? "Published Course" : "Published Courses"}
        </span>
      </div>

      {/* Course List */}
      <div className="divide-y divide-slate-200">
        {courses.map((course) => {
          const totalEnrolled = course.enrollments.length;
          const isOpen = Boolean(openCourseIds[course.id]);

          return (
            <div key={course.id} className="p-6 hover:bg-slate-50/70 transition-colors">
              {/* Row Header */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                {/* Top Left: Title, Code, Status, Meta */}
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-base text-slate-900">{course.title}</span>
                    <span className="font-mono text-xs text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                      {course.code}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      <CheckCircle className="w-3 h-3" />
                      PUBLISHED
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-500 flex-wrap">
                    <span>Level: <strong className="text-slate-700">{course.level}</strong></span>
                    <span>•</span>
                    <span>Price: <strong className="text-slate-700">₦{course.price.toLocaleString()}</strong></span>
                    <span>•</span>
                    <Link
                      href={`/courses/${course.slug || course.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-700 hover:text-blue-600 inline-flex items-center gap-1 font-medium"
                    >
                      <span>View Public Page</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                </div>

                {/* Top Right: Instructor & Enrolled Count */}
                <div className="flex items-center gap-6">
                  {/* Instructor Info */}
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-semibold text-xs flex items-center justify-center uppercase">
                      {course.instructorName.charAt(0)}
                    </div>
                    <div className="text-left">
                      <div className="text-xs font-semibold text-slate-900">{course.instructorName}</div>
                      <div className="text-[11px] text-slate-500">{course.instructorEmail}</div>
                    </div>
                  </div>

                  {/* Total Enrolled */}
                  <div className="text-right">
                    <div className="text-xs text-slate-500">Total Enrolled</div>
                    <div className="text-lg font-bold text-[#2B82C9] font-mono">
                      {totalEnrolled} {totalEnrolled === 1 ? "Student" : "Students"}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Left Toggle Button */}
              <div className="mt-4 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => toggleCourse(course.id)}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer select-none bg-blue-50 hover:bg-blue-100/70 border border-blue-200 px-3.5 py-1.5 rounded-xl transition"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>View Student Roster ({totalEnrolled})</span>
                  <ChevronDown className={`w-3.5 h-3.5 text-blue-600 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
                </button>

                {/* Expandable Roster Dropdown Panel */}
                {isOpen && (
                  <div className="mt-3 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                    {totalEnrolled === 0 ? (
                      <div className="py-6 px-4 text-center text-xs text-slate-500">
                        No students enrolled in this course yet.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                            <tr>
                              <th scope="col" className="px-3 py-2.5">STUDENT</th>
                              <th scope="col" className="px-3 py-2.5">EMAIL ADDRESS</th>
                              <th scope="col" className="px-3 py-2.5">WHATSAPP</th>
                              <th scope="col" className="px-3 py-2.5">ENROLLED DATE</th>
                              <th scope="col" className="px-3 py-2.5">STATUS</th>
                              <th scope="col" className="px-3 py-2.5 text-right">PROGRESS</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 bg-white">
                            {course.enrollments.map((enrollment) => {
                              const enrolledDateFormatted = new Date(enrollment.enrolledAt).toLocaleDateString("en-US", {
                                year: "numeric",
                                month: "short",
                                day: "numeric",
                              });
                              const chatUrl = buildWhatsAppChatUrl(
                                enrollment.whatsappNumber,
                                `Hello ${enrollment.name || "there"}, reaching out from Subway Schools...`
                              );

                              return (
                                <tr key={enrollment.id} className="hover:bg-slate-50 transition-colors">
                                  <td className="px-3 py-2.5 font-medium text-slate-900">
                                    <span className="block truncate max-w-[160px]" title={enrollment.name}>
                                      {enrollment.name}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2.5 font-mono text-slate-700">
                                    <span className="block truncate max-w-[200px]" title={enrollment.email}>
                                      {enrollment.email}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2.5 whitespace-nowrap">
                                    {enrollment.whatsappNumber && chatUrl ? (
                                      <div className="inline-flex items-center gap-1.5">
                                        <span className="font-mono text-slate-700">
                                          {enrollment.whatsappNumber}
                                        </span>
                                        <a
                                          href={chatUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[10px] transition-colors"
                                        >
                                          <MessageCircle className="w-3 h-3" />
                                          <span>Chat</span>
                                        </a>
                                      </div>
                                    ) : (
                                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] bg-slate-100 text-slate-500 border border-slate-200">
                                        Not provided
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-3 py-2.5 text-slate-500 whitespace-nowrap">
                                    {enrolledDateFormatted}
                                  </td>
                                  <td className="px-3 py-2.5 whitespace-nowrap">
                                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                      {enrollment.status}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2.5 text-right font-mono text-slate-700 whitespace-nowrap">
                                    {enrollment.progressPercent}%
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
