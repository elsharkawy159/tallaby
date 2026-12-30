/**
 * Whether a form shows the newest page the server sent. Not while somebody types and
 * another admin saved: their page stays, with a message, until they reload or undo.
 * `shown` and `sent` are revisions; `accepted` after their own save or a reload.
 */
export const showsNew = ({ shown, sent, dirty, accepted }: { shown: string; sent: string; dirty: boolean; accepted: boolean }): boolean => shown === sent || !dirty || accepted;
