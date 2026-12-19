import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { eventSchema } from "./eventSchema";
import { toISOFromLocalInput, toLocalInputFromISO } from "../../utils/format";
import { getErrorMessage } from "../../api/errors";
import Button from "../ui/Button";
import Input from "../ui/Input";
import Textarea from "../ui/Textarea";
import FormField from "../ui/FormField";
import Alert from "../ui/Alert";

const emptyValues = {
  title: "",
  description: "",
  category: "",
  date: "",
  venueName: "",
  venueAddress: "",
  image: "",
  capacity: "",
};

const toFormValues = (event) =>
  event
    ? {
        title: event.title,
        description: event.description,
        category: event.category,
        date: toLocalInputFromISO(event.date),
        venueName: event.venue?.name || "",
        venueAddress: event.venue?.address || "",
        image: event.image || "",
        capacity: event.capacity,
      }
    : emptyValues;

// mode "create": sends every field. mode "edit": sends only changed fields (F17).
export default function EventForm({ mode = "create", event, onSubmit, submitLabel, onCancel }) {
  const [serverError, setServerError] = useState("");
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm({ resolver: zodResolver(eventSchema), defaultValues: toFormValues(event) });

  const description = useWatch({ control, name: "description" }) || "";
  const image = useWatch({ control, name: "image" });
  const editing = mode === "edit";

  const submit = async (values) => {
    setServerError("");
    let payload;
    if (editing) {
      payload = {};
      if (dirtyFields.title) payload.title = values.title;
      if (dirtyFields.description) payload.description = values.description;
      if (dirtyFields.category) payload.category = values.category;
      if (dirtyFields.date) payload.date = toISOFromLocalInput(values.date);
      if (dirtyFields.image) payload.image = values.image;
      if (dirtyFields.capacity) payload.capacity = values.capacity;
      if (dirtyFields.venueName || dirtyFields.venueAddress) {
        payload.venue = { name: values.venueName, address: values.venueAddress };
      }
      if (Object.keys(payload).length === 0) {
        setServerError("No changes to save.");
        return;
      }
    } else {
      payload = {
        title: values.title,
        description: values.description,
        category: values.category,
        date: toISOFromLocalInput(values.date),
        venue: { name: values.venueName, address: values.venueAddress },
        capacity: values.capacity,
      };
      if (values.image) payload.image = values.image;
    }
    try {
      await onSubmit(payload);
    } catch (err) {
      setServerError(getErrorMessage(err));
    }
  };

  return (
    <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
      {serverError && <Alert type="error">{serverError}</Alert>}
      <FormField label="Title" error={errors.title?.message} required>
        <Input {...register("title")} />
      </FormField>
      <FormField
        label="Description"
        error={errors.description?.message}
        helper={`${description.length}/3000`}
        required
      >
        <Textarea rows={5} {...register("description")} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Category" error={errors.category?.message} required>
          <Input placeholder="e.g. Music, Tech" {...register("category")} />
        </FormField>
        <FormField label="Date & time" error={errors.date?.message} required>
          <Input type="datetime-local" {...register("date")} />
        </FormField>
        <FormField label="Venue name" error={errors.venueName?.message} required>
          <Input {...register("venueName")} />
        </FormField>
        <FormField label="Venue address" error={errors.venueAddress?.message} required>
          <Input {...register("venueAddress")} />
        </FormField>
        <FormField
          label="Capacity"
          error={errors.capacity?.message}
          helper={editing ? `Minimum: ${event?.allocatedTicketQuantity ?? 0} (tickets already allocated)` : undefined}
          required
        >
          <Input type="number" min={1} step={1} {...register("capacity")} />
        </FormField>
        <FormField label="Image URL" error={errors.image?.message} helper="Optional">
          <Input type="url" placeholder="https://…" {...register("image")} />
        </FormField>
      </div>
      {image && /^https?:\/\/\S+$/i.test(image) && (
        <img
          src={image}
          alt="Preview"
          className="h-40 w-full max-w-md rounded-lg border border-slate-200 object-cover"
          onError={(e) => (e.currentTarget.style.display = "none")}
          onLoad={(e) => (e.currentTarget.style.display = "block")}
        />
      )}
      <div className="flex gap-2 pt-2">
        <Button type="submit" loading={isSubmitting}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
