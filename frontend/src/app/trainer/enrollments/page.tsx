"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  getTrainerEnrollments,
  getEnrollmentStatusLabel,
  getEnrollmentStatusColor,
  formatPrice,
} from "@/services/trainer";
import { TrainerEnrollment } from "@/types/trainer";

const colorClasses: {
  [key: string]: { badge: string; text: string };
} = {
  slate: {
    badge: "bg-slate-100 text-slate-800",
    text: "text-slate-600",
  },
  amber: {
    badge: "bg-amber-100 text-amber-800",
    text: "text-amber-600",
  },
  green: {
    badge: "bg-green-100 text-green-800",
    text: "text-green-600",
  },
  blue: {
    badge: "bg-blue-100 text-blue-800",
    text: "text-blue-600",
  },
  red: {
    badge: "bg-red-100 text-red-800",
    text: "text-red-600",
  },
};

export default function TrainerEnrollments() {
  const [enrollments, setEnrollments] = useState<TrainerEnrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadEnrollments() {
      try {
        const data = await getTrainerEnrollments();
        setEnrollments(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load enrollments");
      } finally {
        setLoading(false);
      }
    }

    loadEnrollments();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 p-8">
        <div className="mx-auto max-w-6xl">
          <div className="animate-pulse space-y-4">
            <div className="h-10 w-40 rounded bg-slate-200"></div>
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-20 rounded-lg bg-slate-200"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 py-12 px-4">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="mb-8">
          <Link href="/trainer/dashboard" className="text-sm text-cyan-600 hover:text-cyan-700">
            ← Back to Dashboard
          </Link>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">Student Enrollments</h1>
          <p className="mt-2 text-slate-600">
            View all students enrolled in your courses
          </p>
        </div>

        {error && (
          <div className="mb-6 rounded-lg bg-red-50 p-4 text-red-600">
            <p className="text-sm">{error}</p>
          </div>
        )}

        {enrollments.length === 0 ? (
          <div className="rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 p-12 text-center">
            <p className="text-slate-600">No enrollments yet</p>
          </div>
        ) : (
          <div className="space-y-4">
            {enrollments.map((enrollment) => {
              const statusColor = getEnrollmentStatusColor(enrollment.status);
              const classes = colorClasses[statusColor] || colorClasses.slate;

              return (
                <div
                  key={enrollment.id}
                  className="rounded-lg bg-white p-6 shadow-sm ring-1 ring-slate-200 hover:shadow-md transition"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3">
                        <h3 className="text-lg font-semibold text-slate-900">
                          {enrollment.course?.title || "Unknown Course"}
                        </h3>
                        <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${classes.badge}`}>
                          {getEnrollmentStatusLabel(enrollment.status)}
                        </span>
                      </div>

                      <div className="mt-3 grid gap-4 md:grid-cols-3">
                        <div>
                          <p className="text-xs text-slate-500 uppercase tracking-wide">Student</p>
                          <p className="mt-1 font-medium text-slate-900">
                            {enrollment.user?.name || "Unknown User"}
                          </p>
                          <p className="text-sm text-slate-600">
                            {enrollment.user?.email || "No email"}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-slate-500 uppercase tracking-wide">Enrolled</p>
                          <p className="mt-1 text-sm text-slate-900">
                            {new Date(enrollment.createdAt).toLocaleDateString()}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-slate-500 uppercase tracking-wide">Price</p>
                          <p className="mt-1 text-sm font-semibold text-slate-900">
                            {formatPrice(Number(enrollment.course?.price || 0))}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
