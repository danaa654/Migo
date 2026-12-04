import { Loader2, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { postJson } from '@/lib/post-json';

type Contact = { name: string; phone: string; display: string } | null;

const field =
    'w-full rounded-md border border-m-line bg-m-card px-3 py-2 text-sm text-m-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-m-accent';

/**
 * "Emergency contact" card for the passenger's profile page. One person: name + Philippine mobile number.
 * The SOS button on the ride page uses it: the passenger can text this person their live tracking link.
 * The checkbox records that the contact agreed, because the number belongs to another person.
 */
export default function EmergencyContactCard() {
    const [contact, setContact] = useState<Contact | undefined>(undefined);
    const [editing, setEditing] = useState(false);
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [consent, setConsent] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [note, setNote] = useState<string | null>(null);

    useEffect(() => {
        void (async () => {
            try {
                const r = await fetch('/customer/emergency-contact', {
                    credentials: 'same-origin',
                    headers: { Accept: 'application/json' },
                });
                if (r.ok) {
                    const d = (await r.json()) as { contact: Contact };
                    setContact(d.contact);
                    setEditing(d.contact === null);
                } else setContact(null);
            } catch {
                setContact(null);
            }
        })();
    }, []);

    const edit = () => {
        setName(contact?.name ?? '');
        setPhone('');
        setConsent(false);
        setError(null);
        setNote(null);
        setEditing(true);
    };

    const save = async () => {
        setBusy(true);
        setError(null);
        const r = await postJson<{ contact?: Contact }>(
            '/customer/emergency-contact',
            { name, phone, consent },
        );
        if (r.ok) {
            setContact(r.data.contact ?? null);
            setEditing(false);
            setNote('Emergency contact saved.');
        } else setError(r.message);
        setBusy(false);
    };

    const remove = async () => {
        if (!window.confirm('Remove your emergency contact?')) return;
        setBusy(true);
        const r = await postJson<{ contact?: Contact }>(
            '/customer/emergency-contact/remove',
            {},
        );
        if (r.ok) {
            setContact(null);
            setEditing(true);
            setName('');
            setPhone('');
            setConsent(false);
            setNote('Emergency contact removed.');
        } else setError(r.message);
        setBusy(false);
    };

    return (
        <section
            className="rounded-lg border border-m-line bg-m-card shadow-sm"
            aria-labelledby="emergency-heading"
        >
            <div className="flex items-start gap-3 border-b border-m-line px-6 py-4 sm:px-8">
                <span className="mt-0.5 flex size-9 items-center justify-center rounded-lg bg-m-red/10 text-m-redtext">
                    <ShieldAlert className="size-5" aria-hidden />
                </span>
                <div>
                    <h2
                        id="emergency-heading"
                        className="text-base font-semibold text-m-ink"
                    >
                        Emergency contact
                    </h2>
                    <p className="text-sm text-m-muted">
                        Someone you trust. If you press SOS during a trip, you
                        can send them your live tracking link in one tap.
                    </p>
                </div>
            </div>

            <div className="space-y-4 px-6 py-5 sm:px-8">
                {contact === undefined && (
                    <p className="flex items-center gap-2 text-sm text-m-muted">
                        <Loader2 className="size-4 animate-spin" aria-hidden />{' '}
                        Loading…
                    </p>
                )}

                {contact && !editing && (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <p className="text-sm font-semibold text-m-ink">
                                {contact.name}
                            </p>
                            <p className="text-sm text-m-muted">
                                {contact.display}
                            </p>
                        </div>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={edit}
                                className="rounded-md border border-m-line px-4 py-2 text-sm font-semibold text-m-accent transition hover:border-m-accent/50"
                            >
                                Change
                            </button>
                            <button
                                type="button"
                                disabled={busy}
                                onClick={remove}
                                className="rounded-md border border-m-line px-4 py-2 text-sm font-semibold text-m-redtext transition hover:bg-m-red/5 disabled:opacity-60"
                            >
                                Remove
                            </button>
                        </div>
                    </div>
                )}

                {editing && (
                    <form
                        className="space-y-3"
                        onSubmit={(e) => {
                            e.preventDefault();
                            void save();
                        }}
                        noValidate
                    >
                        <div>
                            <label
                                htmlFor="ec-name"
                                className="mb-1.5 block text-sm font-medium"
                            >
                                Contact name
                            </label>
                            <input
                                id="ec-name"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                maxLength={80}
                                autoComplete="off"
                                className={field}
                            />
                        </div>
                        <div>
                            <label
                                htmlFor="ec-phone"
                                className="mb-1.5 block text-sm font-medium"
                            >
                                Mobile number
                            </label>
                            <input
                                id="ec-phone"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                inputMode="tel"
                                placeholder="0917 123 4567"
                                maxLength={30}
                                autoComplete="off"
                                className={field}
                            />
                        </div>
                        <label className="flex cursor-pointer items-start gap-2.5 text-sm">
                            <input
                                type="checkbox"
                                checked={consent}
                                onChange={(e) => setConsent(e.target.checked)}
                                className="mt-1 size-4 accent-[var(--m-forest)]"
                            />
                            <span>
                                This person agreed to be my emergency contact,
                                and I agree that my trip link may be sent to
                                them when I press SOS.
                            </span>
                        </label>
                        {error && (
                            <p className="text-sm text-m-redtext" role="alert">
                                {error}
                            </p>
                        )}
                        <div className="flex gap-2">
                            <button
                                type="submit"
                                disabled={busy}
                                className="rounded-md bg-m-forest px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-m-forest-hover disabled:opacity-60"
                            >
                                {busy ? 'Saving…' : 'Save contact'}
                            </button>
                            {contact && (
                                <button
                                    type="button"
                                    onClick={() => setEditing(false)}
                                    className="rounded-md border border-m-line px-4 py-2 text-sm font-semibold text-m-body transition hover:bg-m-page"
                                >
                                    Cancel
                                </button>
                            )}
                        </div>
                    </form>
                )}

                {note && !error && (
                    <p className="text-sm text-m-greentext" role="status">
                        {note}
                    </p>
                )}
                <p className="text-xs text-m-muted">
                    Only you and Migo Support (during an SOS) can see this
                    number. Migo does not text them for you; you send the
                    message from your own phone.
                </p>
            </div>
        </section>
    );
}
