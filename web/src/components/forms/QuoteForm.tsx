import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { Product } from "@/types/product";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { CheckboxField, SelectField, TextAreaField, TextField } from "@/components/ui/FormField";
import { Honeypot } from "@/components/forms/Honeypot";
import { useFormSubmission } from "@/hooks/useFormSubmission";
import {
  budgetOptions,
  hasErrors,
  projectTypeOptions,
  timelineOptions,
  validateQuoteRequest,
  type FieldErrors,
  type QuoteRequest,
} from "@/lib/validation";
import { site } from "@/config/site";

export const QUOTE_FORM_NAME = "cotizacion";

// La solicitud se responde en tres pasos cortos: qué necesitas, cuánto y cuándo, y a dónde responderte.
const STEPS: { title: string; fields: (keyof QuoteRequest)[] }[] = [
  { title: "¿Qué necesitas?", fields: ["projectType", "product", "problem"] },
  { title: "Presupuesto y plazo", fields: ["budget", "timeline"] },
  { title: "¿A dónde te respondo?", fields: ["name", "email", "company", "consent"] },
];

export function QuoteForm({ products, initialProductSlug = "" }: { products: Product[]; initialProductSlug?: string }) {
  const validInitial = products.some((p) => p.slug === initialProductSlug) ? initialProductSlug : "";

  const [values, setValues] = useState<QuoteRequest>({
    name: "",
    email: "",
    company: "",
    product: validInitial,
    projectType: validInitial ? "producto-catalogo" : "",
    problem: "",
    budget: "",
    timeline: "",
    consent: false,
  });
  const [botField, setBotField] = useState("");
  const [errors, setErrors] = useState<FieldErrors<QuoteRequest>>({});
  const { status, limited, submit, reset } = useFormSubmission(QUOTE_FORM_NAME);
  const [step, setStep] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isLast = step === STEPS.length - 1;

  // Al cambiar de paso el foco va al título del paso nuevo: quien usa teclado o lector de pantalla no se pierde.
  useEffect(() => {
    if (step > 0) headingRef.current?.focus();
  }, [step]);

  function update<K extends keyof QuoteRequest>(key: K, value: QuoteRequest[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function validateAll() {
    return validateQuoteRequest(
      values,
      products.map((p) => p.slug),
    );
  }

  /** Valida solo los campos del paso actual; si todo está bien, avanza. */
  function next() {
    const all = validateAll();
    const stepErrors = Object.fromEntries(STEPS[step].fields.filter((f) => all[f]).map((f) => [f, all[f]])) as FieldErrors<QuoteRequest>;
    setErrors(stepErrors);
    if (!hasErrors(stepErrors)) setStep(step + 1);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    // Enter en un paso intermedio equivale a "Continuar".
    if (!isLast) return next();

    const validationErrors = validateAll();
    setErrors(validationErrors);
    if (hasErrors(validationErrors)) {
      // Si falta algo de un paso anterior, se vuelve a él.
      const firstBad = STEPS.findIndex((st) => st.fields.some((f) => validationErrors[f]));
      if (firstBad >= 0 && firstBad !== step) setStep(firstBad);
      return;
    }

    // Al admin le llegan las etiquetas que la persona vio, no los códigos internos de cada opción.
    const label = (options: readonly { value: string; label: string }[], value: string) =>
      options.find((option) => option.value === value)?.label ?? value;
    await submit({
      name: values.name.trim(),
      email: values.email.trim(),
      message: values.problem.trim(),
      fields: [
        ["Empresa o proyecto", values.company.trim()],
        ["Tipo de proyecto", label(projectTypeOptions, values.projectType)],
        ["Producto de referencia", products.find((p) => p.slug === values.product)?.name ?? ""],
        ["Presupuesto orientativo", label(budgetOptions, values.budget)],
        ["Plazo deseado", label(timelineOptions, values.timeline)],
      ],
      botField,
    });
  }

  if (status === "success") {
    return (
      <div className="flex flex-col gap-4">
        <Alert variant="success">
          <p className="font-semibold">Recibí tu solicitud.</p>
          <p className="mt-1 text-text-muted">
            La reviso personalmente y te respondo a <strong className="text-text">{values.email}</strong> con preguntas
            sobre el alcance o una primera propuesta. Normalmente en uno o dos días hábiles.
          </p>
        </Alert>
        <Button variant="secondary" onClick={reset} className="self-start">
          Enviar otra solicitud
        </Button>
      </div>
    );
  }

  return (
    <form name={QUOTE_FORM_NAME} onSubmit={handleSubmit} noValidate className="relative flex flex-col gap-5">
      <Honeypot value={botField} onChange={setBotField} />

      <div>
        <ol className="flex gap-1.5" aria-label="Progreso de la solicitud">
          {STEPS.map((st, index) => (
            <li
              key={st.title}
              aria-current={index === step ? "step" : undefined}
              className={`h-1.5 flex-1 rounded-full transition-colors ${index <= step ? "bg-brand" : "bg-border-strong"}`}
            >
              <span className="sr-only">
                Paso {index + 1}: {st.title}
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-[13px] text-text-muted">
          Paso {step + 1} de {STEPS.length}
        </p>
        <h3 ref={headingRef} tabIndex={-1} className="mt-1 text-2xl font-semibold text-text outline-none">
          {STEPS[step].title}
        </h3>
      </div>

      {step === 0 && (
        <>
          <SelectField
            label="Tipo de proyecto"
            name="projectType"
            required
            value={values.projectType}
            onChange={(e) => update("projectType", e.target.value)}
            error={errors.projectType}
          >
            <option value="">Selecciona una opción</option>
            {projectTypeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </SelectField>

          <TextAreaField
            label="¿Qué problema quieres resolver?"
            name="problem"
            required
            rows={5}
            hint="Cómo lo haces hoy y qué te gustaría que pasara. Mínimo 20 caracteres."
            value={values.problem}
            onChange={(e) => update("problem", e.target.value)}
            error={errors.problem}
          />

          <SelectField
            label="Producto de referencia"
            name="product"
            hint="Opcional."
            value={values.product}
            onChange={(e) => update("product", e.target.value)}
            error={errors.product}
          >
            <option value="">Ninguno en particular</option>
            {products.map((product) => (
              <option key={product.slug} value={product.slug}>
                {product.name}
              </option>
            ))}
          </SelectField>
        </>
      )}

      {step === 1 && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <SelectField
            label="Presupuesto orientativo"
            name="budget"
            required
            value={values.budget}
            onChange={(e) => update("budget", e.target.value)}
            error={errors.budget}
          >
            <option value="">Selecciona una opción</option>
            {budgetOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </SelectField>

          <SelectField
            label="Plazo deseado"
            name="timeline"
            required
            value={values.timeline}
            onChange={(e) => update("timeline", e.target.value)}
            error={errors.timeline}
          >
            <option value="">Selecciona una opción</option>
            {timelineOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </SelectField>
        </div>
      )}

      {step === 2 && (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <TextField
              label="Nombre"
              name="name"
              autoComplete="name"
              required
              value={values.name}
              onChange={(e) => update("name", e.target.value)}
              error={errors.name}
            />
            <TextField
              label="Correo electrónico"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={values.email}
              onChange={(e) => update("email", e.target.value)}
              error={errors.email}
            />
          </div>

          <TextField
            label="Empresa o proyecto"
            name="company"
            autoComplete="organization"
            hint="Opcional."
            value={values.company}
            onChange={(e) => update("company", e.target.value)}
            error={errors.company}
          />

          <CheckboxField
            name="consent"
            checked={values.consent}
            onChange={(e) => update("consent", e.target.checked)}
            error={errors.consent}
            label={
              <>
                Acepto que {site.brand.name} use estos datos solo para responder a esta solicitud, según el{" "}
                <Link to="/privacidad" className="text-text underline">
                  aviso de privacidad
                </Link>
                .
              </>
            }
          />
        </>
      )}

      {status === "error" && (
        <Alert variant="error">
          {limited
            ? "Llegaron varios envíos seguidos desde tu conexión. Espera unos minutos e inténtalo de nuevo, o escribe directamente a "
            : "No se pudo enviar la solicitud. Revisa tu conexión e inténtalo de nuevo, o escribe directamente a "}
          <a href={`mailto:${site.contact.email}`} className="underline">
            {site.contact.email}
          </a>
          .
        </Alert>
      )}

      {hasErrors(errors) && (
        <p role="alert" className="text-sm text-danger">
          Revisa los campos marcados para continuar.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {step > 0 && (
          <Button variant="ghost" size="lg" onClick={() => setStep(step - 1)}>
            Atrás
          </Button>
        )}
        {isLast ? (
          <Button type="submit" size="lg" isLoading={status === "submitting"}>
            {status === "submitting" ? "Enviando…" : "Enviar solicitud"}
          </Button>
        ) : (
          <Button type="submit" size="lg">
            Continuar
          </Button>
        )}
      </div>
    </form>
  );
}
