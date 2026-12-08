'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { FaGraduationCap } from 'react-icons/fa';
import { isFeatureEnabled } from '@/lib/featureFlags';
import SupportModal from '@/components/support/SupportModal';
import { getSupportUnreadCount } from '@/lib/api';
import { getPusherClient } from '@/lib/pusherClient';
import {
  FiGrid,
  FiUsers,
  FiUser,
  FiUserPlus,
  FiLayers,
  FiCalendar,
  FiSettings,
  FiChevronDown,
  FiX,
  FiCheckSquare,
  FiBarChart2,
  FiBell,
  FiBook,
  FiCreditCard,
  FiPrinter,
  FiClipboard,
  FiEdit3,
  FiBookOpen,
  FiClock,
  FiSend,
  FiTrendingUp,
  FiFileText,
  FiHeadphones,
} from 'react-icons/fi';

// `permKey` (RBAC permission key, see prisma/rbacPermissions.js) gates an
// item for Principal/Admin/Accountant/SuperAdmin, on top of the existing
// `featureKey` (per-school module toggle) — both must pass. Only added
// where the permission catalog actually has a matching key; a module the
// catalog doesn't cover (Homework, Calendar) is left ungated
// here, same "don't build for a key that doesn't exist" call as the rest
// of this RBAC project.
const ADMIN_NAV_ITEMS = [
  { label: 'Dashboard', href: '/dashboard', icon: FiGrid },
  {
    label: 'Academics',
    icon: FiBookOpen,
    basePath: '/dashboard/academics',
    children: [
      { label: 'Academic Sessions', href: '/dashboard/sessions', icon: FiCalendar, permKey: 'settings.view' },
      { label: 'Classes & Sections', href: '/dashboard/classes', icon: FiLayers, permKey: 'classes.view' },
      { label: 'Subjects', href: '/dashboard/academics/subjects', icon: FiBook, permKey: 'subjects.view' },
      { label: 'Time Table', href: '/dashboard/academics/timetable', icon: FiClock, permKey: 'timetable.view' },
      { label: 'Calendar', href: '/dashboard/academics/calendar', icon: FiCalendar, permKey: 'classes.view' },
    ],
  },
  {
    label: 'Students',
    icon: FiUsers,
    basePath: '/dashboard/students',
    children: [
      { label: 'All Students', href: '/dashboard/students', icon: FiUsers, permKey: 'students.view' },
      { label: 'Add Student', href: '/dashboard/students/add', icon: FiUserPlus, permKey: 'students.create' },
      { label: 'Student List', href: '/dashboard/students/list', icon: FiPrinter, permKey: 'students.view' },
      { label: 'Promote Students', href: '/dashboard/students/promote', icon: FiTrendingUp, permKey: 'students.update' },
    ],
  },
  {
    label: 'Teachers',
    icon: FiUser,
    basePath: '/dashboard/teachers',
    children: [
      { label: 'All Teachers', href: '/dashboard/teachers', icon: FiUsers, permKey: 'teachers.view' },
      { label: 'Add Teacher', href: '/dashboard/teachers/add', icon: FiUserPlus, permKey: 'teachers.create' },
    ],
  },
  {
    label: 'Fees',
    icon: FiCreditCard,
    basePath: '/dashboard/fees',
    featureKey: 'fees',
    children: [
      { label: 'Fee Structures', href: '/dashboard/fees/structures', icon: FiLayers, permKey: 'fees.view' },
      { label: 'Student Fees', href: '/dashboard/fees/students', icon: FiUsers, permKey: 'fees.view' },
      { label: 'Payments', href: '/dashboard/fees/payments', icon: FiCreditCard, permKey: 'fees.view' },
    ],
  },
  {
    label: 'Attendance',
    icon: FiCheckSquare,
    basePath: '/dashboard/attendance',
    children: [
      { label: 'Attendance Reports', href: '/dashboard/attendance/reports', icon: FiBarChart2, permKey: 'attendance.student.report' },
      { label: 'Daily Attendance', href: '/dashboard/attendance/daily', icon: FiCheckSquare, permKey: 'attendance.student.mark' },
      { label: 'Staff Attendance', href: '/dashboard/attendance/staff', icon: FiUser, permKey: 'attendance.teacher.view' },
    ],
  },
  {
    label: 'Communication',
    icon: FiSend,
    basePath: '/dashboard/notices',
    children: [
      { label: 'Notices', href: '/dashboard/notices', icon: FiBell, permKey: 'notices.view' },
      { label: 'Homework', href: '/dashboard/homework', icon: FiBook, featureKey: 'homework' },
    ],
  },
  {
    label: 'Exams',
    icon: FiClipboard,
    basePath: '/dashboard/exams',
    featureKey: 'exams',
    children: [
      { label: 'Exam Dashboard', href: '/dashboard/exams', icon: FiGrid, permKey: 'exams.view' },
      { label: 'Manage Exams', href: '/dashboard/exams/list', icon: FiClipboard, permKey: 'exams.view' },
      { label: 'Enter Marks', href: '/dashboard/marks-entry', icon: FiEdit3, permKey: 'marks.enter' },
      { label: 'Print Marksheet', href: '/dashboard/print-marksheet', icon: FiPrinter, permKey: 'results.view' },
    ],
  },
  {
    label: 'Students Report',
    icon: FiTrendingUp,
    basePath: '/dashboard/performance',
    featureKey: 'studentReports',
    children: [
      { label: 'Monthly Reports', href: '/dashboard/performance/monthly', icon: FiClipboard, permKey: 'performanceReports.view' },
      { label: 'Yearly Reports', href: '/dashboard/performance/yearly', icon: FiTrendingUp, permKey: 'performanceReports.view' },
      { label: 'Subject Tests', href: '/dashboard/performance/tests', icon: FiFileText, permKey: 'performanceReports.view' },
    ],
  },
  { label: 'Leave Requests', href: '/dashboard/leave', icon: FiClock, featureKey: 'leave', permKey: 'leave.approve' },
  { label: 'School Settings', href: '/dashboard/settings', icon: FiSettings, permKey: 'settings.view' },
];

// A Teacher only ever marks/views attendance and views (never manages) the
// students in their own classes — no Teachers/Classes/Sessions/Settings, and
// no "Add Student" child. This list is the UI half of the restriction; the
// authoritative half is lib/roleGuard.js's server-side redirects, since a
// hidden link alone doesn't stop someone typing the URL directly.
// Valid values for the Support popup's ?support= deep link — matches
// SupportModal.jsx's own screen names (minus 'thread', which is reached via
// ?supportTicket instead, never directly by name).
const SUPPORT_SCREENS = ['tickets', 'form', 'help'];

const TEACHER_NAV_ITEMS = [
  { label: 'Dashboard', href: '/dashboard', icon: FiGrid },
  {
    label: 'Students',
    icon: FiUsers,
    basePath: '/dashboard/students',
    children: [
      { label: 'All Students', href: '/dashboard/students', icon: FiUsers },
      { label: 'Student List', href: '/dashboard/students/list', icon: FiPrinter },
    ],
  },
  {
    label: 'Attendance',
    icon: FiCheckSquare,
    basePath: '/dashboard/attendance',
    children: [
      { label: 'Attendance Reports', href: '/dashboard/attendance/reports', icon: FiBarChart2 },
      { label: 'Daily Attendance', href: '/dashboard/attendance/daily', icon: FiCheckSquare },
    ],
  },
  {
    label: 'Academics',
    icon: FiBookOpen,
    basePath: '/dashboard/academics',
    children: [
      // Every Teacher can view any class's timetable now — only editing
      // stays restricted to a Class Teacher's own class (see
      // app/dashboard/academics/timetable/page.jsx).
      { label: 'Time Table', href: '/dashboard/academics/timetable', icon: FiClock },
      // Read-only for a Teacher — same whole-school events Admin sees, no
      // Add/Edit drawer (see TeacherCalendarView.jsx).
      { label: 'Calendar', href: '/dashboard/academics/calendar', icon: FiCalendar },
    ],
  },
  {
    label: 'Communication',
    icon: FiSend,
    basePath: '/dashboard/notices',
    children: [
      // Scoped content, not a scoped-away module — a Teacher sees/posts
      // Notices and Homework for their own classes (plus whole-school
      // Notices), so this stays a full nav entry rather than being hidden
      // like Teachers/Classes.
      { label: 'Notices', href: '/dashboard/notices', icon: FiBell },
      { label: 'Homework', href: '/dashboard/homework', icon: FiBook, featureKey: 'homework' },
    ],
  },
  {
    label: 'Exams',
    icon: FiClipboard,
    basePath: '/dashboard/exams',
    featureKey: 'exams',
    children: [
      // Only meaningful for a Class Teacher (they can add their own class's
      // subjects to an exam's date sheet — see lib/examSchedules.js's
      // assertCanManageSchedule); the page itself 404s for anyone else's exam.
      { label: 'My Exams', href: '/dashboard/exams/list', icon: FiClipboard },
      { label: 'Marks Entry', href: '/dashboard/marks-entry', icon: FiEdit3 },
      { label: 'Print Marksheet', href: '/dashboard/print-marksheet', icon: FiPrinter },
    ],
  },
  {
    label: 'Students Report',
    icon: FiTrendingUp,
    basePath: '/dashboard/performance',
    featureKey: 'studentReports',
    children: [
      // Monthly/Yearly Reports are a Class Teacher's own homeroom
      // reporting — a Teacher who isn't a Class Teacher of any class only
      // gets Subject Tests (they can still test/grade a subject they
      // teach without owning a homeroom). See filterByClassTeacher below.
      { label: 'Monthly Reports', href: '/dashboard/performance/monthly', icon: FiClipboard, permKey: 'performanceReports.view', classTeacherOnly: true },
      { label: 'Yearly Reports', href: '/dashboard/performance/yearly', icon: FiTrendingUp, permKey: 'performanceReports.view', classTeacherOnly: true },
      { label: 'Subject Tests', href: '/dashboard/performance/tests', icon: FiFileText, permKey: 'performanceReports.view' },
    ],
  },
  { label: 'My Leave', href: '/dashboard/leave', icon: FiClock, featureKey: 'leave' },
];

// Drops any top-level item or group child whose `featureKey` the school has
// disabled; a group left with zero children is dropped entirely rather than
// rendered empty. Items with no `featureKey` (core modules) always pass.
function filterByFeatures(navItems, disabledFeatures) {
  return navItems
    .map((item) => {
      if (item.children) {
        if (item.featureKey && !isFeatureEnabled(disabledFeatures, item.featureKey)) return null;
        const children = item.children.filter((child) => !child.featureKey || isFeatureEnabled(disabledFeatures, child.featureKey));
        return children.length ? { ...item, children } : null;
      }
      return item.featureKey && !isFeatureEnabled(disabledFeatures, item.featureKey) ? null : item;
    })
    .filter(Boolean);
}

// Same shape as filterByFeatures, gating on `permKey` against the signed-in
// user's real permission set instead of a school's disabledFeatures.
// `permissions === null` (no RBAC user resolved — see app/dashboard/
// layout.jsx) means show everything unfiltered, matching this app's
// pre-existing behavior before permission-gating existed.
function filterByPermissions(navItems, permissions) {
  if (!permissions) return navItems;
  const has = (key) => permissions.includes(key);
  return navItems
    .map((item) => {
      if (item.children) {
        const children = item.children.filter((child) => !child.permKey || has(child.permKey));
        return children.length ? { ...item, children } : null;
      }
      return item.permKey && !has(item.permKey) ? null : item;
    })
    .filter(Boolean);
}

// Drops a `classTeacherOnly` child for a Teacher who isn't the Class
// Teacher of any class — Admin-tier never has this flag on anything so
// it's a no-op for them regardless of the flag passed in.
function filterByClassTeacher(navItems, isClassTeacher) {
  return navItems
    .map((item) => {
      if (item.children) {
        const children = item.children.filter((child) => !child.classTeacherOnly || isClassTeacher);
        return children.length ? { ...item, children } : null;
      }
      return item.classTeacherOnly && !isClassTeacher ? null : item;
    })
    .filter(Boolean);
}

// On phones (below lg) sub-items (`isChild`) show a radio dot instead of an
// icon; from lg up they keep the icon + gradient active pill.
function NavLink({ label, href, icon: Icon, isActive, badge, onNavigate, isChild = false }) {
  const activeClass = isChild
    ? 'text-white font-semibold lg:font-medium lg:bg-gradient-to-r lg:from-[#2563EB] lg:to-[#7C3AED] lg:shadow'
    : 'bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-white shadow';
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition cursor-pointer ${
        isActive ? activeClass : 'text-purple-200 hover:bg-white/5 hover:text-white'
      }`}
    >
      {isChild && (
        <span
          className={`lg:hidden w-3.5 h-3.5 rounded-full shrink-0 border-2 ${
            isActive ? 'border-white bg-white' : 'border-purple-300/60'
          }`}
        />
      )}
      <Icon className={`w-[18px] h-[18px] ${isChild ? 'hidden lg:block' : ''}`} />
      <span className="flex-1">{label}</span>
      {badge > 0 && (
        <span className="flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-semibold">
          {badge}
        </span>
      )}
    </Link>
  );
}

function NavGroup({ item, pathname, isExpanded, onToggle, onNavigate }) {
  const isChildActive = item.children.some((child) => pathname === child.href);

  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition cursor-pointer ${
          isChildActive ? 'text-white' : 'text-purple-200 hover:bg-white/5 hover:text-white'
        } ${isExpanded ? 'bg-white/10 lg:bg-transparent' : ''}`}
      >
        <item.icon className="w-[18px] h-[18px]" />
        <span className="flex-1 text-left">{item.label}</span>
        <FiChevronDown className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : '-rotate-90 lg:rotate-0'}`} />
      </button>

      <div
        className="grid transition-[grid-template-rows] duration-300 ease-in-out"
        style={{ gridTemplateRows: isExpanded ? '1fr' : '0fr' }}
      >
        <div className="overflow-hidden">
          <div className="mt-1 ml-4 pl-4 border-l border-white/10 space-y-1 pb-1">
            {item.children.map((child) => (
              <NavLink key={child.href} {...child} isChild isActive={pathname === child.href} onNavigate={onNavigate} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Sidebar({ isOpen = false, onClose, school, role, permissions = null, roleKey = null, pendingLeaveCount = 0, isClassTeacher = false }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const displayName = school?.displayName || 'SchoolApp 360';
  // Accountant keeps notices.view (can still reach a notice directly), but
  // the Communication GROUP (with Homework alongside it) is noise in their
  // sidebar — financial staff never touch Homework and never browse
  // notices as a group workflow, unlike every other role that holds
  // notices.view and genuinely wants the full group. Swapped for one flat
  // "Notices" link instead of dropping access entirely.
  const navItems = filterByClassTeacher(
    filterByPermissions(
      filterByFeatures(role === 'Teacher' ? TEACHER_NAV_ITEMS : ADMIN_NAV_ITEMS, school?.disabledFeatures),
      permissions
    ),
    isClassTeacher
  ).map((item) =>
    roleKey === 'Accountant' && item.label === 'Communication'
      ? { label: 'Notices', href: '/dashboard/notices', icon: FiBell }
      : item
  );
  // Accordion: only one group's children are expanded at a time. Starts
  // open on whichever group contains the current page (same default the
  // old per-group local state had), computed once — matches the rest of
  // this component's mount-time-only pathname handling.
  const [expandedLabel, setExpandedLabel] = useState(
    () => navItems.find((item) => item.children?.some((child) => pathname === child.href))?.label ?? null
  );
  // Notification Bell's support deep links:
  // - ?supportTicket=xyz (see lib/support.js's addReply/updateTicketStatus)
  //   opens the popup straight to that ticket's thread.
  // - ?support=tickets|form|help opens the popup on that section directly.
  // Derived straight from the URL on every render (not mirrored into state)
  // so a later Notification Bell click — router.push while Sidebar is
  // already mounted on /dashboard, which never remounts it — is picked up
  // immediately, same as the very first load.
  const supportTicketParam = searchParams.get('supportTicket');
  const supportScreenParam = SUPPORT_SCREENS.includes(searchParams.get('support')) ? searchParams.get('support') : null;
  const [manualSupportOpen, setManualSupportOpen] = useState(false);
  const supportOpen = manualSupportOpen || Boolean(supportTicketParam) || Boolean(supportScreenParam);
  const initialSupportTicketId = supportTicketParam;
  const initialSupportScreen = supportScreenParam || 'tickets';
  const [supportUnreadCount, setSupportUnreadCount] = useState(0);

  const refreshSupportUnreadCount = () => {
    getSupportUnreadCount()
      .then((data) => setSupportUnreadCount(data.count))
      .catch(() => {});
  };

  // The deep-link params stay in the URL for as long as the popup is open
  // (that's what keeps it open across re-renders) and are stripped only on
  // close, here — not in an effect, so there's no race between "just
  // opened" and "already stripped before the user saw it".
  const closeSupport = () => {
    setManualSupportOpen(false);
    if (supportTicketParam || supportScreenParam) {
      const params = new URLSearchParams(searchParams);
      params.delete('supportTicket');
      params.delete('support');
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }
    refreshSupportUnreadCount();
  };

  useEffect(() => {
    refreshSupportUnreadCount();
  }, []);

  // Live badge update — a SuperAdmin reply or status change elsewhere
  // pushes here instead of the badge staying stale until the next page
  // load. Falls back fine without it (the mount-time fetch above still
  // reflects whatever happened on page load) if Pusher is ever unreachable.
  useEffect(() => {
    if (!school?.id) return;
    const pusher = getPusherClient();
    const channel = pusher.subscribe(`support-school-${school.id}`);
    channel.bind('ticket-updated', refreshSupportUnreadCount);
    return () => {
      channel.unbind('ticket-updated', refreshSupportUnreadCount);
      pusher.unsubscribe(`support-school-${school.id}`);
    };
  }, [school?.id]);

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`print:hidden fixed lg:static inset-y-0 left-0 z-40 w-[80vw] lg:w-64 shrink-0 bg-gradient-to-b from-purple-950 to-indigo-950 text-white flex flex-col h-full transition-transform duration-200 ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex items-center justify-between px-5 py-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex items-center justify-center w-9 h-9 rounded-lg bg-white overflow-hidden shrink-0">
              {school?.logoUrl ? (
                <img src={school.logoUrl} alt={displayName} className="w-full h-full object-contain p-1" />
              ) : (
                <FaGraduationCap className="w-5 h-5 text-purple-900" />
              )}
            </span>
            <div className="min-w-0">
              <p className="text-base font-bold leading-tight truncate">{displayName}</p>
              <p className="text-xs text-purple-300 leading-tight">
                {role === 'Teacher' ? 'Teacher' : 'School Admin'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden text-purple-200 hover:text-white cursor-pointer"
          >
            <FiX className="w-5 h-5" />
          </button>
        </div>

        <nav className="sidebar-nav-scroll flex-1 px-3 mt-2 pb-3 space-y-1 overflow-y-auto">
          {navItems.map((item) =>
            item.children ? (
              <NavGroup
                key={item.label}
                item={item}
                pathname={pathname}
                isExpanded={expandedLabel === item.label}
                onToggle={() => setExpandedLabel((prev) => (prev === item.label ? null : item.label))}
                onNavigate={onClose}
              />
            ) : (
              <NavLink
                key={item.href}
                {...item}
                isActive={pathname === item.href.split('?')[0]}
                badge={item.href === '/dashboard/leave' ? pendingLeaveCount : undefined}
                onNavigate={onClose}
              />
            )
          )}
        </nav>

        <div className="px-3 pb-5 pt-2 border-t border-white/10 lg:border-0 lg:pt-0">
          <button
            type="button"
            onClick={() => {
              setManualSupportOpen(true);
              onClose?.();
            }}
            className="relative w-full flex items-center justify-start gap-3 px-3 py-2.5 rounded-lg border border-transparent text-sm font-medium text-white hover:bg-white/5 lg:justify-center lg:gap-2 lg:px-0 lg:border-purple-400/30 transition cursor-pointer"
          >
            <FiHeadphones className="lg:hidden w-[18px] h-[18px]" />
            Support
            {supportUnreadCount > 0 && (
              <span className="flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-semibold">
                {supportUnreadCount}
              </span>
            )}
          </button>
        </div>
      </aside>

      {supportOpen && (
        <SupportModal
          key={initialSupportTicketId || initialSupportScreen}
          initialTicketId={initialSupportTicketId}
          initialScreen={initialSupportScreen}
          onClose={closeSupport}
        />
      )}
    </>
  );
}
