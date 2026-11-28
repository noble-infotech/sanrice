import { useEffect, useRef, useState } from "react";
import { createEnquiry } from "../api/client";
import { useSite } from "../context/SiteContext";
import { CheckIcon, CloseIcon } from "./Icons";

const empty = { name: "", phone: "", email: "", quantity: "", message: "" };
const MESSAGE_MAX = 1000;

// Same rules as the Django backend (backend/enquiries/validators.py).
const NAME_RE = /^[A-Za-z஀-௿][A-Za-z஀-௿ .'-]*$/; // English or Tamil letters
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function mobileDigits(value) {
  let d = value.replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return d;
}

function validateField(name, value) {
  const v = value.trim();
  switch (name) {
    case "name":
      if (!v) return "Please enter your name.";
      if (v.length < 2) return "Name must be at least 2 letters.";
      if (!NAME_RE.test(v)) return "Name can contain only letters, spaces, dots and apostrophes.";
      return "";
    case "phone":
      if (!v) return "Please enter your mobile number.";
      if (!/^[6-9]\d{9}$/.test(mobileDigits(v)))
        return "Enter a valid 10-digit Indian mobile number (starting with 6, 7, 8 or 9).";
      return "";
    case "email":
      if (v && !EMAIL_RE.test(v)) return "Enter a valid email address.";
      return "";
    case "quantity":
      if (!v) return "";
      if (!/^\d+$/.test(v)) return "Enter the number of bags as a whole number.";
      if (Number(v) < 1) return "Quantity must be at least 1 bag.";
      if (Number(v) > 100000) return "For orders above 100,000 bags please call us.";
      return "";
    case "message":
      if (v.length > MESSAGE_MAX) return `Message is too long (maximum ${MESSAGE_MAX} characters).`;
      return "";
    default:
      return "";
  }
}

export default function EnquiryModal({ product, onClose }) {
  const { settings } = useSite();
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [formError, setFormError] = useState(""); // message not tied to one field
  const [status, setStatus] = useState("idle"); // idle | sending | sent | offline
  const firstField = useRef(null);

  useEffect(() => {
    firstField.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const update = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    // Re-check a field as the user fixes it, once they've left it the first time.
    if (touched[name]) setErrors((er) => ({ ...er, [name]: validateField(name, value) }));
  };

  const blur = (e) => {
    const { name, value } = e.target;
    setTouched((t) => ({ ...t, [name]: true }));
    setErrors((er) => ({ ...er, [name]: validateField(name, value) }));
  };

  const validateAll = () => {
    const e = {};
    Object.keys(empty).forEach((k) => {
      const msg = validateField(k, form[k]);
      if (msg) e[k] = msg;
    });
    setErrors(e);
    setTouched({ name: true, phone: true, email: true, quantity: true, message: true });
    return Object.keys(e).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!validateAll()) return;
    setStatus("sending");
    try {
      await createEnquiry({
        product: product?.id ?? null,
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        quantity: form.quantity.trim() === "" ? null : Number(form.quantity),
        message: form.message.trim(),
      });
      setStatus("sent");
    } catch (err) {
      const res = err.response;
      if (res && res.status === 400 && res.data && typeof res.data === "object") {
        // Validation errors from Django – show them under the right fields.
        const { non_field_errors, detail, ...fields } = res.data;
        setErrors(Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, [].concat(v).join(" ")])));
        setFormError([].concat(non_field_errors || detail || []).join(" "));
        setStatus("idle");
      } else if (res && res.status === 429) {
        setFormError("Too many enquiries from this device. Please try again later or call us.");
        setStatus("idle");
      } else {
        setStatus("offline"); // server not reachable / server error
      }
    }
  };

  const whatsappText = encodeURIComponent(
    `Hello SAN Rice, I'd like to enquire about ${product ? `${product.name} (${product.weight})` : "your rice"}.`
  );

  const fieldProps = (name) => ({
    name,
    value: form[name],
    onChange: update,
    onBlur: blur,
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
    className: errors[name] ? "has-error" : "",
  });

  const ErrorText = ({ name }) =>
    errors[name] ? (
      <span id={`${name}-error`} className="form__error" role="alert">
        {errors[name]}
      </span>
    ) : null;

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="enquiry-title" onMouseDown={onClose}>
      <div className="modal__card" onMouseDown={(e) => e.stopPropagation()}>
        <button className="modal__close" onClick={onClose} aria-label="Close">
          <CloseIcon />
        </button>

        {status === "sent" ? (
          <div className="modal__done">
            <span className="modal__tick"><CheckIcon width={28} height={28} /></span>
            <h2>Thank you!</h2>
            <p>We've received your enquiry and will call you back shortly.</p>
            <button className="btn btn--red" onClick={onClose}>Close</button>
          </div>
        ) : (
          <>
            <h2 id="enquiry-title" className="modal__title">Enquire Now</h2>
            {product && (
              <p className="modal__product">
                {product.name} · {product.brand?.name} · {product.weight}
              </p>
            )}

            <form onSubmit={submit} noValidate className="form">
              <label>
                Name *
                <input ref={firstField} {...fieldProps("name")} maxLength={100} autoComplete="name" />
                <ErrorText name="name" />
              </label>
              <label>
                Mobile *
                <input
                  {...fieldProps("phone")}
                  maxLength={16}
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="98765 43210"
                />
                <ErrorText name="phone" />
              </label>
              <label>
                Email
                <input {...fieldProps("email")} type="email" maxLength={254} autoComplete="email" />
                <ErrorText name="email" />
              </label>
              <label>
                Quantity (bags)
                <input
                  {...fieldProps("quantity")}
                  type="number"
                  min="1"
                  max="100000"
                  step="1"
                  inputMode="numeric"
                  placeholder="e.g. 10"
                />
                <ErrorText name="quantity" />
              </label>
              <label className="form__full">
                Message
                <textarea {...fieldProps("message")} rows="3" maxLength={MESSAGE_MAX} />
                <span className="form__hint">
                  {form.message.length}/{MESSAGE_MAX}
                </span>
                <ErrorText name="message" />
              </label>

              {formError && <p className="form__alert form__full" role="alert">{formError}</p>}

              {status === "offline" && (
                <p className="form__alert form__full" role="alert">
                  Sorry, we couldn't send your enquiry right now. Please{" "}
                  <a href={`https://wa.me/${settings.whatsapp}?text=${whatsappText}`} target="_blank" rel="noreferrer">
                    message us on WhatsApp
                  </a>{" "}
                  or call {settings.phone}.
                </p>
              )}

              <button className="btn btn--red form__full" disabled={status === "sending"}>
                {status === "sending" ? "Sending…" : "Send Enquiry"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
