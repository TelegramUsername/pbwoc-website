import { dayOf } from "@/content/timeline";

/** What goes in a proposal and how to write one. Shown on the contributors page and beside the form. */
export default function ProposalGuide() {
  return (
    <>
      <p>
        For each project you apply to, you upload one proposal, as a PDF or a document. It has to be
        in by <b>{dayOf("contributions", "end")}</b>, and you can replace it as often as you like
        until then. You can add your résumé too, but you do not have to.
      </p>
      <p>A page or two is plenty. Cover these:</p>
      <ul>
        <li>
          <b>Why this project:</b> What drew you to it, and what you have learnt about it so far.
        </li>
        <li>
          <b>What you have done:</b> The issues, pull requests, reviews or discussions you took part
          in, with links.
        </li>
        <li>
          <b>What you want to work on:</b> One to three specific things for the coding period, and
          roughly how you would go about them.
        </li>
        <li>
          <b>Your time:</b> How many hours a week you can give, and anything that will take you
          away, such as exams.
        </li>
      </ul>
      <p>
        Write it yourself. Maintainers are choosing someone to work with, so they want to hear how
        you think. A proposal in your own words, rough edges and all, counts for more than a
        polished one, and a maintainer can turn down a proposal that reads as written by AI.
      </p>
    </>
  );
}
