/** What a seller adds to a library section with a form, a video or a countdown, so both drawings show it. Tests only. */
import type { ComponentNode, SectionInstance } from "../../config/schema";
import type { PublicStoreForm, RenderContext } from "../../core/types";
import { FORM_SUBMIT_CLASS, FORM_SUBMIT_INLINE_CLASS, FormFieldsView, formCopy } from "../../sections/forms";

const VIDEOS = ["https://www.youtube.com/watch?v=abcdefghijk", "https://vimeo.com/123456789", "https://cdn.example.com/film.mp4", "https://www.tiktok.com/@glow/video/7123456789012345678"];
/** A playlist of raw files is refused: its rows share one frame. */
const PLAYLIST = VIDEOS.filter((url) => !url.endsWith(".mp4"));

/** The section with its first videos, a form and an end date picked. */
export function withContent<T extends SectionInstance | null>(instance: T): T {
  let video = 0;
  const visit = (node: ComponentNode): ComponentNode => {
    const props = { ...node.props };
    if (node.type === "video") props.url = props.background === true ? VIDEOS[2] : VIDEOS[video++ % VIDEOS.length];
    if (node.type === "videoItem") props.url = PLAYLIST[video++ % PLAYLIST.length];
    if (node.type === "storeForm") props.formId = "form-1";
    if (node.type === "countdown") props.endsAt = "2099-01-01T00:00:00.000Z";
    return { ...node, props, children: node.children.map(visit) };
  };
  return instance && { ...instance, componentTree: instance.componentTree?.map(visit) };
}

const FORM: PublicStoreForm = {
  id: "form-1",
  submitLabel: "Send",
  successMessage: "Thanks",
  fields: [
    { key: "name", type: "text", label: "Name", required: true, width: "half" },
    { key: "phone", type: "phone", label: "Phone", required: false, width: "half" },
    { key: "message", type: "textarea", label: "Message", required: false },
  ] as PublicStoreForm["fields"],
};

/** The storefront's `StoreForm`, still. */
export const formHost: Pick<RenderContext, "forms" | "renderForm"> = {
  forms: { [FORM.id]: FORM },
  renderForm: (form, id, options) => {
    const inline = options?.layout === "inline";
    const submit = (
      <button type="submit" className={inline ? `${FORM_SUBMIT_CLASS} ${FORM_SUBMIT_INLINE_CLASS}` : FORM_SUBMIT_CLASS}>
        {formCopy(form, "en").submitLabel}
      </button>
    );
    return (
      <form className={inline ? "space-y-3" : "space-y-5"}>
        <FormFieldsView form={form} idPrefix={`f-${id}`} locale="en" layout={options?.layout} submit={inline ? submit : undefined} />
        {!inline && submit}
      </form>
    );
  },
};
