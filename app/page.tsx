"use client";

import { useEffect, useMemo, useState } from "react";
import styles from "./page.module.css";
import {
  DEPARTMENTS,
  matchesDepartment,
  type Reservation,
  type Task,
} from "@/lib/departments";

const POLL_INTERVAL_MS = 5000;
const TICK_INTERVAL_MS = 1000;
const NEW_THRESHOLD_MS = 5 * 60 * 1000;

function formatRelativeTime(iso: string, nowMs: number): string {
  const diffMs = nowMs - new Date(iso).getTime();
  const diffSec = Math.max(0, Math.floor(diffMs / 1000));

  if (diffSec < 10) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}h ago`;
  return new Date(iso).toLocaleDateString();
}

function formatDateTime(date: string, time: string): string {
  const dt = new Date(`${date}T${time}`);
  if (Number.isNaN(dt.getTime())) return `${date} ${time}`;
  return dt.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusClass(status: string): string {
  const normalized = status.toLowerCase();
  if (["pending", "requested"].includes(normalized)) return styles.statusPending;
  if (["in_progress", "in-progress", "processing"].includes(normalized))
    return styles.statusProgress;
  if (["confirmed", "done", "completed"].includes(normalized))
    return styles.statusDone;
  if (["cancelled", "canceled", "rejected"].includes(normalized))
    return styles.statusCancelled;
  return styles.statusDefault;
}

export default function Dashboard() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;

    async function fetchData() {
      try {
        const [tasksRes, reservationsRes] = await Promise.all([
          fetch("/api/tasks", { cache: "no-store" }),
          fetch("/api/reservations", { cache: "no-store" }),
        ]);
        const tasksJson = await tasksRes.json();
        const reservationsJson = await reservationsRes.json();

        if (!tasksRes.ok) throw new Error(tasksJson.error || "Failed to load tasks");
        if (!reservationsRes.ok)
          throw new Error(reservationsJson.error || "Failed to load reservations");

        if (!cancelled) {
          setTasks(tasksJson.tasks ?? []);
          setReservations(reservationsJson.reservations ?? []);
          setError(null);
          setLastUpdated(Date.now());
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load dashboard data");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchData();
    const pollId = setInterval(fetchData, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(pollId);
    };
  }, []);

  useEffect(() => {
    const tickId = setInterval(() => setNow(Date.now()), TICK_INTERVAL_MS);
    return () => clearInterval(tickId);
  }, []);

  const grouped = useMemo(() => {
    return DEPARTMENTS.map((dept) => {
      const deptTasks = tasks
        .filter((t) => matchesDepartment(t.department, dept.keywords))
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
      const deptReservations = reservations
        .filter((r) => matchesDepartment(r.facility, dept.keywords))
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
      return { ...dept, tasks: deptTasks, reservations: deptReservations };
    });
  }, [tasks, reservations]);

  const unclassifiedCount = useMemo(() => {
    return tasks.filter(
      (t) => !DEPARTMENTS.some((d) => matchesDepartment(t.department, d.keywords))
    ).length;
  }, [tasks]);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>StayFlow · Operations Dashboard</h1>
          <p className={styles.subtitle}>Live tasks and reservations by department</p>
        </div>
        <div className={styles.liveIndicator}>
          <span className={styles.liveDot} />
          <span>
            {lastUpdated
              ? `Updated ${formatRelativeTime(new Date(lastUpdated).toISOString(), now)}`
              : "Connecting…"}
          </span>
        </div>
      </header>

      {error && <div className={styles.errorBanner}>⚠ {error}</div>}

      {loading ? (
        <div className={styles.loading}>Loading dashboard…</div>
      ) : (
        <div className={styles.grid}>
          {grouped.map((dept) => (
            <section key={dept.key} className={styles.card}>
              <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>
                  <span aria-hidden>{dept.emoji}</span> {dept.label}
                </span>
                <span className={styles.cardCount}>{dept.tasks.length} tasks</span>
              </div>

              <div className={styles.section}>
                <h2 className={styles.sectionTitle}>Tasks</h2>
                {dept.tasks.length === 0 ? (
                  <p className={styles.empty}>No active tasks</p>
                ) : (
                  <ul className={styles.list}>
                    {dept.tasks.map((task) => {
                      const isNew =
                        now - new Date(task.created_at).getTime() < NEW_THRESHOLD_MS;
                      return (
                        <li
                          key={task.id}
                          className={`${styles.item} ${isNew ? styles.itemNew : ""}`}
                        >
                          <div className={styles.itemTop}>
                            <span className={styles.itemName}>
                              {task.guest_name} · Room {task.room_number}
                            </span>
                            <div className={styles.itemBadges}>
                              {isNew && <span className={styles.badgeNew}>NEW</span>}
                              <span className={`${styles.statusPill} ${statusClass(task.status)}`}>
                                {task.status}
                              </span>
                            </div>
                          </div>
                          <p className={styles.itemType}>{task.type}</p>
                          <p className={styles.itemDescription}>{task.description}</p>
                          <p className={styles.itemTime}>
                            {formatRelativeTime(task.created_at, now)}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className={styles.section}>
                <h2 className={styles.sectionTitle}>Reservations</h2>
                {dept.reservations.length === 0 ? (
                  <p className={styles.empty}>No reservations</p>
                ) : (
                  <ul className={styles.list}>
                    {dept.reservations.map((res) => (
                      <li key={res.id} className={styles.item}>
                        <div className={styles.itemTop}>
                          <span className={styles.itemName}>
                            {res.guest_name} · Room {res.room_number}
                          </span>
                          <span className={`${styles.statusPill} ${statusClass(res.status)}`}>
                            {res.status}
                          </span>
                        </div>
                        <p className={styles.itemType}>{res.facility}</p>
                        <p className={styles.itemTime}>{formatDateTime(res.date, res.time)}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          ))}
        </div>
      )}

      {unclassifiedCount > 0 && (
        <p className={styles.footerNote}>
          {unclassifiedCount} other task{unclassifiedCount === 1 ? "" : "s"} not shown
          (department not matched to Kitchen or Spa)
        </p>
      )}
    </div>
  );
}
