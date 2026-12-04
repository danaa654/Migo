import {
    BadgeCheck,
    CircleAlert,
    Clock,
    Eye,
    FileText,
    FolderOpen,
    IdCard,
    ImageIcon,
} from 'lucide-react';

export type BikerProfile = {
    full_name: string;
    email: string;
    phone: string | null;
    address: string | null;
    photo_url: string | null;
    vehicle_type: string | null;
    license_number: string | null;
    license_expiry: string | null;
    plate_number: string | null;
    registered_at: string | null;
};
export type BikerDocument = {
    type: string;
    label: string;
    available: boolean;
    is_image: boolean;
    url: string | null;
};

const date = (raw: string | null) => {
    if (!raw) return '—';
    const d = new Date(raw.length === 10 ? `${raw}T00:00:00` : raw);

    return isNaN(d.getTime())
        ? '—'
        : d.toLocaleDateString('en-PH', { dateStyle: 'medium' });
};

/** One overall result for the document check, in the rider's words. */
function verification(
    status: string | undefined,
    remarks: string | null | undefined,
) {
    switch (status) {
        case 'verified':
            return {
                label: 'Documents verified',
                cls: 'bg-emerald-100 text-emerald-800',
                icon: BadgeCheck,
                note: 'Migo staff checked your original documents in person.',
            };
        case 'failed':
            return {
                label: 'Needs attention',
                cls: 'bg-red-100 text-red-800',
                icon: CircleAlert,
                note: remarks
                    ? `Staff remarks: ${remarks}`
                    : 'Please visit the Migo office with your original documents.',
            };
        default:
            return {
                label: 'Waiting for in-person check',
                cls: 'bg-amber-100 text-amber-800',
                icon: Clock,
                note: 'Your files were received. Bring the ORIGINAL documents to the Migo office so staff can verify them.',
            };
    }
}

/** A small label + value pair printed on the ID. */
function Field({
    label,
    value,
    mono = false,
}: {
    label: string;
    value: string | null | undefined;
    mono?: boolean;
}) {
    return (
        <div className="min-w-0">
            <dt className="text-[8px] font-bold tracking-wider text-[var(--b-muted)] uppercase">
                {label}
            </dt>
            <dd
                className={`truncate text-xs leading-snug font-semibold text-[var(--b-ink)] ${mono ? 'font-mono tracking-wide' : ''}`}
                title={value || undefined}
            >
                {value || '—'}
            </dd>
        </div>
    );
}

/** The rider's profile, printed like a compact ID card. */
function RiderIdCard({
    profile,
    status,
}: {
    profile: BikerProfile;
    status: ReturnType<typeof verification>;
}) {
    const StatusIcon = status.icon;
    const initial = profile.full_name.trim().charAt(0).toUpperCase() || '?';
    const photo =
        'h-24 w-[4.5rem] shrink-0 self-start rounded-md border-2 border-m-forest/25 object-cover shadow-sm';

    return (
        <article
            aria-label={`Rider ID of ${profile.full_name}`}
            className="relative w-full max-w-[24rem] overflow-hidden rounded-xl border border-[var(--b-line)] bg-gradient-to-br from-m-mint via-[var(--b-card)] to-[var(--b-card)] shadow-md"
        >
            <span
                aria-hidden
                className="pointer-events-none absolute -right-8 -bottom-8 size-32 rounded-full bg-m-forest/5"
            />

            {/* Header strip */}
            <header className="relative flex items-center justify-between gap-2 bg-gradient-to-r from-[#1B5240] via-[#17483A] to-[#0F2F25] px-3 py-1.5 text-white">
                <div className="leading-tight">
                    <p className="text-sm font-extrabold tracking-widest">
                        MIGO
                    </p>
                    <p className="text-[8px] font-semibold tracking-[0.18em] text-white/75 uppercase">
                        Rider application ID
                    </p>
                </div>
                <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold ${status.cls}`}
                >
                    <StatusIcon className="size-3" aria-hidden /> {status.label}
                </span>
            </header>

            {/* Photo + details */}
            <div className="relative grid grid-cols-[auto_minmax(0,1fr)] gap-3 p-3">
                {profile.photo_url ? (
                    <a
                        href={profile.photo_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="View profile photo"
                        className="shrink-0 self-start"
                    >
                        <img
                            src={profile.photo_url}
                            alt={`Profile photo of ${profile.full_name}`}
                            className={photo}
                        />
                    </a>
                ) : (
                    <span
                        aria-hidden
                        className={`${photo} flex items-center justify-center bg-m-mint text-3xl font-extrabold text-m-forest`}
                    >
                        {initial}
                    </span>
                )}

                <div className="min-w-0">
                    <p className="text-base leading-tight font-extrabold break-words text-[var(--b-ink)]">
                        {profile.full_name}
                    </p>
                    <p className="mt-0.5 inline-flex items-center rounded bg-m-forest/10 px-1.5 py-px text-[9px] font-bold tracking-wide text-[var(--b-greentext)] uppercase">
                        Rider
                        {profile.vehicle_type
                            ? ` · ${profile.vehicle_type}`
                            : ''}
                    </p>
                    <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5">
                        <Field
                            label="License no."
                            value={profile.license_number}
                            mono
                        />
                        <Field
                            label="Expires"
                            value={date(profile.license_expiry)}
                        />
                        <Field
                            label="Plate no."
                            value={profile.plate_number}
                            mono
                        />
                        <Field
                            label="Applied on"
                            value={date(profile.registered_at)}
                        />
                    </dl>
                </div>

                <dl className="col-span-2 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-dashed border-[var(--b-line2)] pt-2">
                    <div className="col-span-2">
                        <Field label="Home address" value={profile.address} />
                    </div>
                    <Field label="Contact no." value={profile.phone} />
                    <Field label="Email" value={profile.email} />
                </dl>
            </div>

            {/* Barcode footer */}
            <footer className="relative flex items-center gap-3 border-t border-[var(--b-line)] bg-m-forest/5 px-3 py-1.5">
                <span
                    aria-hidden
                    className="h-4 flex-1 bg-[repeating-linear-gradient(90deg,var(--b-ink)_0_2px,transparent_2px_4px,var(--b-ink)_4px_5px,transparent_5px_8px,var(--b-ink)_8px_11px,transparent_11px_13px)] opacity-70"
                />
                <span className="font-mono text-[9px] font-semibold tracking-widest text-[var(--b-muted)]">
                    {profile.plate_number || 'MIGO'}
                </span>
            </footer>
        </article>
    );
}

/** One submitted file, drawn as a sheet of paper tucked inside the folder. */
function DocumentSheet({ d }: { d: BikerDocument }) {
    const Icon =
        d.type === 'license' ? IdCard : d.is_image ? ImageIcon : FileText;

    return (
        <li className="flex items-center gap-2.5 rounded-md border border-t-2 border-[var(--b-line)] border-t-m-forest/40 bg-[var(--b-card)] px-2.5 py-2 shadow-sm">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-m-mint text-m-forest">
                <Icon className="size-3.5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[var(--b-ink)]">
                    {d.label}
                </p>
                <p
                    className={`text-[11px] ${d.available ? 'text-emerald-700' : 'text-[var(--b-muted)]'}`}
                >
                    {d.available ? 'Submitted' : 'No file on record'}
                </p>
            </div>
            {d.available && d.url && (
                <a
                    href={d.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--b-line)] px-2 py-0.5 text-[11px] font-semibold text-[var(--b-ink)] hover:bg-m-mint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m-accent"
                >
                    <Eye className="size-3" aria-hidden /> View
                </a>
            )}
        </li>
    );
}

/** The submitted files, kept in a folder: a tab on top, sheets inside, a front lip with the staff note. */
function DocumentFolder({
    documents,
    note,
}: {
    documents: BikerDocument[];
    note: string;
}) {
    const submitted = documents.filter((d) => d.available).length;

    return (
        <div className="min-w-0">
            {/* Folder tab */}
            <span className="inline-flex items-center gap-1.5 rounded-t-lg border border-b-0 border-[#F59E0B]/35 bg-[#F59E0B]/20 px-3 py-1 text-xs font-bold text-[var(--b-amber)]">
                <FolderOpen className="size-3.5" aria-hidden /> Documents you
                submitted
                <span className="rounded-full bg-[var(--b-card)]/70 px-1.5 text-[10px] font-semibold">
                    {submitted}/{documents.length}
                </span>
            </span>

            {/* Folder body */}
            <div className="overflow-hidden rounded-tr-xl rounded-b-xl border border-[#F59E0B]/35 bg-[#F59E0B]/[0.08] shadow-sm">
                <ul className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2">
                    {documents.map((d) => (
                        <DocumentSheet key={d.type} d={d} />
                    ))}
                </ul>
                {/* Front lip of the folder */}
                <p className="border-t border-[#F59E0B]/35 bg-[#F59E0B]/15 px-3 py-1.5 text-[11px] text-[var(--b-body2)]">
                    {note}
                </p>
            </div>
        </div>
    );
}

/** The rider's own submitted profile and documents. View only: nothing here can change an accreditation result. */
export default function BikerApplicationCard({
    profile,
    documents,
    documentStatus,
    documentRemarks,
}: {
    profile: BikerProfile;
    documents: BikerDocument[];
    documentStatus?: string;
    documentRemarks?: string | null;
}) {
    const v = verification(documentStatus, documentRemarks);

    return (
        <section
            className="rounded-xl border border-[var(--b-line)] bg-[var(--b-card)] shadow-sm"
            aria-labelledby="biker-application"
        >
            <div className="border-b border-[var(--b-line)] px-4 py-2.5">
                <h2
                    id="biker-application"
                    className="text-sm font-semibold text-[var(--b-ink)]"
                >
                    My application
                </h2>
                <p className="text-xs text-[var(--b-muted)]">
                    What you submitted to Migo. You can view it here but not
                    change it.
                </p>
            </div>

            <div className="grid grid-cols-1 items-start gap-4 p-3 sm:p-4 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
                <RiderIdCard profile={profile} status={v} />
                <DocumentFolder documents={documents} note={v.note} />
            </div>
        </section>
    );
}
