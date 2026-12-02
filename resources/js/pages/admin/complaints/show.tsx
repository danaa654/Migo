import { Link } from '@inertiajs/react';
import {
    ArrowLeft,
    ExternalLink,
    History,
    MessageSquare,
    ShieldAlert,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import {
    ActionButtons,
    ComplaintActionDialog,
    ComplaintStatusBadge,
    ReporterBadge,
    SafetyBadge,
    TypeBadge,
    pretty,
    type ComplaintAction,
    type PenaltyInfo,
} from '@/components/admin/complaint-shared';
import { shortId } from '@/components/admin/rider-shared';
import AdminLayout, { formatDate } from '@/layouts/admin-layout';

type Party = {
    type: string;
    id: string;
    name: string | null;
    email: string | null;
    phone: string | null;
    url: string;
    found: boolean;
};
type Props = {
    complaint: {
        id: string;
        category: string;
        category_label: string;
        report_type: string;
        type_label: string;
        noun: string;
        is_safety: boolean;
        occurred_at: string | null;
        location: string | null;
        description: string;
        status: string;
        resolution_note: string | null;
        resolved_at: string | null;
        assigned_to: string | null;
        created_at: string | null;
    };
    reporter: Party | null;
    against: Party | null;
    booking: {
        id: string;
        reference: string | null;
        service: string | null;
        pickup: string;
        destination: string;
        status: string;
        rider: string | null;
        created_at: string | null;
    } | null;
    sos: {
        initiator: 'passenger' | 'rider';
        history: {
            previous: number;
            false_alarms: number;
            last_at: string | null;
        };
        status: 'active' | 'cancelled' | 'handled';
        pressed_at: string;
        cancelled_at: string | null;
        latitude: number | null;
        longitude: number | null;
        accuracy_m: number | null;
        location_source:
            | 'passenger'
            | 'rider_phone'
            | 'rider'
            | 'pickup'
            | 'none';
        map_url: string | null;
        tracking_url: string | null;
        contact_name: string | null;
        contact_phone: string | null;
    } | null;
    chat: {
        count: number;
        passenger_name: string | null;
        rider_name: string | null;
        messages: {
            id: number;
            sender: 'passenger' | 'rider';
            body: string;
            quick: boolean;
            created_at: string | null;
        }[];
    } | null;
    history: {
        id: string;
        action: string;
        reason: string | null;
        created_at: string;
        admin_name: string | null;
    }[];
    penalty: PenaltyInfo;
    applied_penalty: {
        severity: string;
        points: number;
        action: string;
        suspension_ends_at: string | null;
        suspension_lifted_at: string | null;
        expires_at: string | null;
    } | null;
    against_active_points: number | null;
};

const ring =
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m-accent';
const eventLabel: Record<string, string> = {
    'complaint.filed': 'Report filed',
    'complaint.investigation_started': 'Review started',
    'complaint.resolved': 'Report resolved',
    'complaint.rejected': 'Report rejected',
    'complaint.penalty_applied': 'Penalty applied',
};
const eventTone: Record<string, string> = {
    'complaint.filed': 'bg-[#F59E0B]',
    'complaint.investigation_started': 'bg-[#7C3AED]',
    'complaint.resolved': 'bg-[#16A36A]',
    'complaint.rejected': 'bg-[#DC2626]',
    'complaint.penalty_applied': 'bg-[#DC2626]',
};

function Card({
    title,
    children,
    right,
}: {
    title: string;
    children: ReactNode;
    right?: ReactNode;
}) {
    return (
        <section className="rounded-lg border border-m-line bg-m-card shadow-sm">
            <div className="flex items-center justify-between gap-2 border-b border-m-line px-4 py-3">
                <h3 className="text-sm font-semibold text-m-ink">{title}</h3>
                {right}
            </div>
            <div className="p-4">{children}</div>
        </section>
    );
}

function PartyCard({
    title,
    party,
    extra,
}: {
    title: string;
    party: Party | null;
    extra?: ReactNode;
}) {
    return (
        <Card
            title={title}
            right={party ? <ReporterBadge type={party.type} /> : undefined}
        >
            {!party ? (
                <p className="text-sm text-m-muted">Not recorded.</p>
            ) : !party.found ? (
                <p className="text-sm text-m-muted">
                    This {party.type} record no longer exists.
                </p>
            ) : (
                <div className="space-y-1 text-sm">
                    <p className="font-medium">{party.name ?? 'Unnamed'}</p>
                    {party.email && (
                        <p className="break-all text-m-muted">{party.email}</p>
                    )}
                    {party.phone && (
                        <p className="text-m-muted">{party.phone}</p>
                    )}
                    {extra}
                    <Link
                        href={party.url}
                        className={`mt-2 inline-flex items-center gap-1.5 rounded text-xs font-medium text-m-accent hover:text-m-accent-hover ${ring}`}
                    >
                        Open {party.type} profile{' '}
                        <ExternalLink className="size-3.5" aria-hidden />
                    </Link>
                </div>
            )}
        </Card>
    );
}

export default function ComplaintShow({
    complaint,
    reporter,
    against,
    booking,
    chat,
    sos,
    history,
    penalty,
    applied_penalty,
    against_active_points,
}: Props) {
    const [action, setAction] = useState<ComplaintAction | null>(null);

    // The list sends "Resolve" here (?resolve=1) because the finding and penalty options live on this page.
    useEffect(() => {
        if (
            complaint.status === 'under_investigation' &&
            new URLSearchParams(window.location.search).get('resolve') === '1'
        ) {
            setAction('resolve');
            window.history.replaceState(null, '', window.location.pathname);
        }
    }, [complaint.status]);
    const closed =
        complaint.status === 'resolved' || complaint.status === 'rejected';

    return (
        <AdminLayout title="Support Center">
            <Link
                href="/admin/complaints"
                className={`mb-4 inline-flex items-center gap-2 rounded text-sm font-medium text-m-accent hover:text-m-accent-hover ${ring}`}
            >
                <ArrowLeft className="size-4" aria-hidden /> Back to Support
                Center
            </Link>

            <div className="mb-6 flex flex-col gap-4 rounded-lg border border-m-line bg-m-card p-4 shadow-sm sm:p-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                    <h2 className="text-xl font-bold">
                        {complaint.category_label}
                    </h2>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-m-muted">
                        <TypeBadge type={complaint.report_type} />
                        {complaint.is_safety && <SafetyBadge />}
                        <ComplaintStatusBadge status={complaint.status} />
                        <span className="font-mono" title={complaint.id}>
                            {shortId(complaint.id)}
                        </span>
                        <span>
                            Filed {formatDate(complaint.created_at, true)}
                        </span>
                        {complaint.assigned_to && (
                            <span>· Handled by {complaint.assigned_to}</span>
                        )}
                    </div>
                </div>
                <div className="flex flex-wrap gap-2">
                    <ActionButtons
                        complaint={{
                            id: complaint.id,
                            status: complaint.status,
                        }}
                        onAction={setAction}
                    />
                </div>
            </div>

            {sos && (
                <section
                    className="mb-6 rounded-lg border-2 border-m-red bg-m-red/5 p-4 shadow-sm sm:p-5"
                    aria-label="SOS alert"
                >
                    <div className="flex flex-wrap items-center gap-3">
                        <ShieldAlert
                            className="size-6 text-m-redtext"
                            aria-hidden
                        />
                        <h3 className="text-lg font-bold text-m-redtext">
                            SOS alert from the {sos.initiator}
                        </h3>
                        <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                sos.status === 'active'
                                    ? 'bg-m-red text-white'
                                    : sos.status === 'cancelled'
                                      ? 'bg-m-amber/15 text-m-amber'
                                      : 'bg-m-green/15 text-m-greentext'
                            }`}
                        >
                            {sos.status === 'active'
                                ? 'ACTIVE: respond now'
                                : sos.status === 'cancelled'
                                  ? 'Passenger says false alarm'
                                  : 'Handled'}
                        </span>
                    </div>
                    <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
                        <dt className="text-m-muted">Pressed</dt>
                        <dd>{formatDate(sos.pressed_at, true)}</dd>
                        <dt className="text-m-muted">History</dt>
                        <dd
                            className={
                                sos.history.false_alarms >= 2
                                    ? 'font-semibold text-m-amber'
                                    : ''
                            }
                        >
                            {sos.history.previous === 0
                                ? `First SOS from this ${sos.initiator}`
                                : `${sos.history.previous} earlier SOS from this ${sos.initiator} (${sos.history.false_alarms} cancelled as false alarm${sos.history.false_alarms === 1 ? '' : 's'})${sos.history.last_at ? `, last ${formatDate(sos.history.last_at, true)}` : ''}`}
                        </dd>
                        {sos.cancelled_at && (
                            <>
                                <dt className="text-m-muted">Cancelled</dt>
                                <dd>
                                    {formatDate(sos.cancelled_at, true)}. Please
                                    confirm the passenger is safe before
                                    closing.
                                </dd>
                            </>
                        )}
                        <dt className="text-m-muted">Location</dt>
                        <dd>
                            {sos.latitude !== null && sos.longitude !== null ? (
                                <>
                                    {sos.latitude.toFixed(5)},{' '}
                                    {sos.longitude.toFixed(5)}
                                    <span className="text-m-muted">
                                        {' '}
                                        (
                                        {sos.location_source === 'passenger'
                                            ? "passenger's phone GPS"
                                            : sos.location_source ===
                                                'rider_phone'
                                              ? "rider's phone GPS"
                                              : sos.location_source === 'rider'
                                                ? "rider's last GPS, the phone location was not available"
                                                : 'pickup point only, no live GPS was available'}
                                        {sos.accuracy_m
                                            ? `, about ${sos.accuracy_m} m accuracy`
                                            : ''}
                                        )
                                    </span>
                                    {sos.map_url && (
                                        <a
                                            href={sos.map_url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className={`ml-2 inline-flex items-center gap-1 text-m-accent underline ${ring}`}
                                        >
                                            Open map{' '}
                                            <ExternalLink
                                                className="size-3"
                                                aria-hidden
                                            />
                                        </a>
                                    )}
                                </>
                            ) : (
                                'No location was available'
                            )}
                        </dd>
                        <dt className="text-m-muted">Live tracking</dt>
                        <dd>
                            {sos.tracking_url ? (
                                <a
                                    href={sos.tracking_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className={`inline-flex items-center gap-1 text-m-accent underline ${ring}`}
                                >
                                    Follow the trip live{' '}
                                    <ExternalLink
                                        className="size-3"
                                        aria-hidden
                                    />
                                </a>
                            ) : (
                                <span className="text-m-muted">
                                    {sos.initiator === 'rider'
                                        ? 'No tracking link (the passenger has not shared this trip)'
                                        : 'Not available (the trip has ended or sharing was stopped)'}
                                </span>
                            )}
                        </dd>
                        {sos.initiator === 'passenger' && (
                            <>
                                <dt className="text-m-muted">
                                    Emergency contact
                                </dt>
                                <dd>
                                    {sos.contact_phone ? (
                                        <>
                                            {sos.contact_name}{' '}
                                            <a
                                                href={`tel:${sos.contact_phone.replace(/\s/g, '')}`}
                                                className={`text-m-accent underline ${ring}`}
                                            >
                                                {sos.contact_phone}
                                            </a>
                                        </>
                                    ) : (
                                        <span className="text-m-muted">
                                            The passenger had not saved one
                                        </span>
                                    )}
                                </dd>
                            </>
                        )}
                    </dl>
                    <p className="mt-3 text-xs text-m-muted">
                        Call both the passenger and the rider, starting with
                        whoever pressed SOS. If nobody can be reached or someone
                        is hurt, escalate to the proper emergency services. The
                        trip chat is shown below.
                    </p>
                </section>
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <div className="space-y-6 lg:col-span-2">
                    <Card title={`${complaint.type_label} details`}>
                        {complaint.report_type === 'incident' && (
                            <dl className="mb-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-b border-m-line pb-3 text-sm">
                                <dt className="text-m-muted">Happened</dt>
                                <dd>
                                    {formatDate(complaint.occurred_at, true)}
                                </dd>
                                <dt className="text-m-muted">Location</dt>
                                <dd>{complaint.location ?? '—'}</dd>
                            </dl>
                        )}
                        <p className="text-sm leading-relaxed whitespace-pre-line">
                            {complaint.description}
                        </p>
                    </Card>

                    {applied_penalty && (
                        <Card title="Penalty applied">
                            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
                                <dt className="text-m-muted">Severity</dt>
                                <dd className="capitalize">
                                    {applied_penalty.severity} (+
                                    {applied_penalty.points}{' '}
                                    {applied_penalty.points === 1
                                        ? 'point'
                                        : 'points'}
                                    )
                                </dd>
                                <dt className="text-m-muted">Action</dt>
                                <dd>{applied_penalty.action}</dd>
                                {applied_penalty.suspension_ends_at && (
                                    <>
                                        <dt className="text-m-muted">
                                            Suspension
                                        </dt>
                                        <dd>
                                            {applied_penalty.suspension_lifted_at
                                                ? `Lifted ${formatDate(applied_penalty.suspension_lifted_at, true)}`
                                                : `Ends ${formatDate(applied_penalty.suspension_ends_at, true)}`}
                                        </dd>
                                    </>
                                )}
                                <dt className="text-m-muted">Points expire</dt>
                                <dd>
                                    {formatDate(
                                        applied_penalty.expires_at,
                                        true,
                                    )}
                                </dd>
                            </dl>
                        </Card>
                    )}

                    {closed && complaint.resolution_note && (
                        <Card
                            title={
                                complaint.status === 'resolved'
                                    ? 'Resolution'
                                    : 'Rejection reason'
                            }
                        >
                            <p className="text-sm leading-relaxed whitespace-pre-line">
                                {complaint.resolution_note}
                            </p>
                            {complaint.resolved_at && (
                                <p className="mt-2 text-xs text-m-muted">
                                    {formatDate(complaint.resolved_at, true)}
                                </p>
                            )}
                        </Card>
                    )}

                    <Card title="Related booking">
                        {!booking ? (
                            <p className="text-sm text-m-muted">
                                This report is not linked to a booking.
                            </p>
                        ) : (
                            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
                                <dt className="text-m-muted">Reference</dt>
                                <dd className="font-mono text-xs">
                                    {booking.reference ?? shortId(booking.id)}
                                </dd>
                                <dt className="text-m-muted">Service</dt>
                                <dd>{booking.service ?? '—'}</dd>
                                <dt className="text-m-muted">Route</dt>
                                <dd>
                                    {booking.pickup}{' '}
                                    <span className="text-m-muted">to</span>{' '}
                                    {booking.destination}
                                </dd>
                                <dt className="text-m-muted">Rider</dt>
                                <dd>{booking.rider ?? '—'}</dd>
                                <dt className="text-m-muted">Status</dt>
                                <dd className="capitalize">
                                    {pretty(booking.status)}
                                </dd>
                                <dt className="text-m-muted">Booked</dt>
                                <dd>{formatDate(booking.created_at, true)}</dd>
                            </dl>
                        )}
                    </Card>

                    {booking && (
                        <Card title="Trip chat (read-only)">
                            {!chat || chat.count === 0 ? (
                                <p className="text-sm text-m-muted">
                                    The passenger and rider did not send any
                                    in-app messages on this trip.
                                </p>
                            ) : (
                                <ul className="space-y-2">
                                    {chat.messages.map((m) => (
                                        <li
                                            key={m.id}
                                            className="rounded-md bg-m-page2 px-3 py-2 text-sm"
                                        >
                                            <div className="flex flex-wrap items-center gap-x-2 text-xs text-m-muted">
                                                <MessageSquare
                                                    className="size-3"
                                                    aria-hidden
                                                />
                                                <span className="font-semibold text-m-ink">
                                                    {m.sender === 'rider'
                                                        ? `Rider${chat.rider_name ? ` (${chat.rider_name})` : ''}`
                                                        : `Passenger${chat.passenger_name ? ` (${chat.passenger_name})` : ''}`}
                                                </span>
                                                <span>
                                                    {formatDate(
                                                        m.created_at,
                                                        true,
                                                    )}
                                                </span>
                                                {m.quick && (
                                                    <span>· quick reply</span>
                                                )}
                                            </div>
                                            <p className="mt-1 break-words whitespace-pre-line">
                                                {m.body}
                                            </p>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </Card>
                    )}
                </div>

                <div className="space-y-6">
                    <PartyCard title="Filed by" party={reporter} />
                    <PartyCard
                        title={
                            complaint.report_type === 'support'
                                ? 'Person involved'
                                : 'Report against'
                        }
                        party={against}
                        extra={
                            against_active_points !== null && (
                                <p className="text-xs text-m-muted">
                                    Active penalty points:{' '}
                                    <strong className="text-m-ink">
                                        {against_active_points}
                                    </strong>
                                </p>
                            )
                        }
                    />

                    <Card
                        title="History"
                        right={
                            <History
                                className="size-4 text-m-muted"
                                aria-hidden
                            />
                        }
                    >
                        {history.length === 0 ? (
                            <p className="text-sm text-m-muted">
                                No decisions have been recorded for this report
                                yet.
                            </p>
                        ) : (
                            <ol className="space-y-4">
                                {history.map((h) => (
                                    <li key={h.id} className="flex gap-3">
                                        <span
                                            className={`mt-1.5 size-2.5 shrink-0 rounded-full ${eventTone[h.action] ?? 'bg-m-muted'}`}
                                            aria-hidden
                                        />
                                        <div className="min-w-0 text-sm">
                                            <p className="font-medium">
                                                {eventLabel[h.action] ??
                                                    h.action}
                                            </p>
                                            <p className="text-xs text-m-muted">
                                                {formatDate(h.created_at, true)}
                                                {h.admin_name
                                                    ? ` · by ${h.admin_name}`
                                                    : ''}
                                            </p>
                                            {h.reason &&
                                                !h.reason.includes(' -> ') && (
                                                    <p className="mt-1 whitespace-pre-line text-m-body">
                                                        {h.reason}
                                                    </p>
                                                )}
                                        </div>
                                    </li>
                                ))}
                            </ol>
                        )}
                    </Card>
                </div>
            </div>

            <ComplaintActionDialog
                complaint={
                    action
                        ? { id: complaint.id, status: complaint.status }
                        : null
                }
                action={action}
                onClose={() => setAction(null)}
                penalty={penalty}
            />
        </AdminLayout>
    );
}
