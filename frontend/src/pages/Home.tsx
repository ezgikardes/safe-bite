import { Link } from "react-router-dom";

const steps = ["Add your triggers", "Take a photo of the label", "See what's in it"];

export default function Home() {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-primary px-6 py-8 text-white md:px-10 md:py-12">
        <h1 className="text-3xl font-bold leading-tight">Is my trigger in this?</h1>
        <p className="mt-3 max-w-md text-base">
          Take a photo of an ingredients label and see which of your reflux or gastritis triggers are in it.
        </p>
        <Link
          to="/scan"
          className="mt-6 inline-block rounded-lg bg-white px-5 py-3 text-sm font-semibold text-primary transition-colors hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
          Check a label
        </Link>
      </div>

      <div>
        <h2 className="mb-3 text-base font-semibold text-text">How it works</h2>
        <ol className="list-inside list-decimal space-y-2 text-base text-text">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>
    </div>
  );
}
