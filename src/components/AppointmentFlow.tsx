import { useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { getProduct } from "../data/repository";
import type { Catalog, SiteContent } from "../data/types";
import { usePickup } from "../pickup/PickupContext";
import { appointmentDates, formatAppointmentDate, getAppointmentAdapter, slotsForDate } from "../services/appointments";
import { storeById } from "../services/pickup";
import { SitePhoto } from "./SitePhoto";

export function AppointmentFlow({ catalog, site }: { catalog: Catalog; site: SiteContent }) {
  const pickup = usePickup();
  const [params] = useSearchParams();
  const product = getProduct(catalog, params.get("product") ?? "");
  const dates = useMemo(() => appointmentDates(site), [site]);
  const [storeId, setStoreId] = useState(pickup.storeId ?? site.stores[0]?.id ?? "");
  const [date, setDate] = useState(dates[0] ?? "");
  const [time, setTime] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const store = storeById(site, storeId);
  const slots = store && date ? slotsForDate(site, store, date) : [];

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!store || !date || !time) return;
    const form = new FormData(event.currentTarget);
    pickup.setStoreId(store.id);
    const result = await getAppointmentAdapter(site.integrations.appointments).request({
      storeId: store.id,
      date,
      time,
      name: String(form.get("name") || ""),
      phone: String(form.get("phone") || ""),
      email: String(form.get("email") || ""),
      carModel: String(form.get("carModel") || ""),
      productSlug: product?.slug ?? null,
    });
    setDone(result.message);
  }

  if (done) {
    return (
      <main className="wrap page">
        <p className="eyebrow">{site.appointments.eyebrow}</p>
        <h1>{site.appointments.confirmTitle}</h1>
        <p>{site.appointments.confirmText}</p>
        <p className="notice">{done}</p>
        <p>
          {store?.name} · {formatAppointmentDate(date)} · {time}
        </p>
        {product ? (
          <p>
            <Link to={`/shop/${product.slug}`}>{product.name}</Link>
          </p>
        ) : null}
        <Link className="btn btn-primary" to="/shop">
          Verder winkelen
        </Link>
      </main>
    );
  }

  return (
    <main className="wrap page">
      <p className="eyebrow">{site.appointments.eyebrow}</p>
      <h1>{site.appointments.title}</h1>
      <SitePhoto
        className="page-photo"
        src={site.media.appointmentPhoto}
        srcSmall={site.media.appointmentPhotoSmall}
        alt={site.media.appointmentPhotoAlt}
        sizes="(max-width: 900px) 92vw, 1160px"
      />
      <p className="appointment-caption">{site.media.appointmentCaption}</p>
      <p className="lead">{site.appointments.intro}</p>
      {product ? <p>Voor {product.name}.</p> : null}
      <p className="notice">{site.appointments.previewNote}</p>
      <form className="checkout appointment-form" onSubmit={(event) => void onSubmit(event)}>
        <label>
          Winkel
          <select
            name="store"
            required
            value={storeId}
            onChange={(event) => {
              setStoreId(event.target.value);
              setTime("");
            }}
          >
            {site.stores.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} – {item.street}
              </option>
            ))}
          </select>
        </label>
        <label>
          Datum
          <select
            name="date"
            required
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              setTime("");
            }}
          >
            {dates.map((item) => (
              <option key={item} value={item}>
                {formatAppointmentDate(item)}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="slot-pick">
          <legend>Tijdslot</legend>
          <div className="slot-grid">
            {slots.map((slot) => (
              <label key={slot.time} className={slot.available ? "slot" : "slot taken"}>
                <input
                  type="radio"
                  name="time"
                  value={slot.time}
                  required
                  disabled={!slot.available}
                  checked={time === slot.time}
                  onChange={() => setTime(slot.time)}
                />
                {slot.time}
                {slot.available ? "" : " · bezet"}
              </label>
            ))}
          </div>
        </fieldset>
        <label>
          Naam
          <input name="name" required autoComplete="name" />
        </label>
        <label>
          Telefoon
          <input name="phone" required autoComplete="tel" />
        </label>
        <label>
          E-mail
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label>
          Automodel
          <input name="carModel" required />
        </label>
        <button className="btn btn-primary" type="submit" disabled={!time}>
          {site.appointments.submit}
        </button>
      </form>
    </main>
  );
}
