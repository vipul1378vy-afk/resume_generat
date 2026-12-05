import React from "react";
import { cleanResumeLines, cleanResumeText, conciseResumeSummary } from "../utils/resumeText";

function ResumeSection({ title, children, className = "" }) {
  return <section className={`resume-section ${className}`}><h3>{title}</h3>{children}</section>;
}

function ProfileAvatar({ formData, className = "resume-monogram", allowPhoto = true }) {
  const photo = allowPhoto && typeof formData.photo === "string" ? formData.photo : "";
  return <div className={`${className}${photo ? " has-photo" : " resume-photo-placeholder"}`} aria-label={photo ? `${formData.name || "Profile"} profile photo` : "No profile photo uploaded"}>
    {photo ? <img className="resume-avatar-image" src={photo} alt={`${formData.name || "Profile"}`} /> : <><svg className="resume-photo-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7.5h3l1.4-2h7.2l1.4 2h3A1.5 1.5 0 0 1 21.5 9v9A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18V9A1.5 1.5 0 0 1 4 7.5Z" /><circle cx="12" cy="13" r="3.5" /></svg><span className="resume-photo-prompt">Add photo</span></>}
  </div>;
}

function ResumeHeader({ formData, contact, showContact = true, showMonogram = true, allowPhoto = true }) {
  return (
    <header className="resume-document-header">
      {showMonogram && <ProfileAvatar formData={formData} allowPhoto={allowPhoto} />}
      <div className="resume-document-name"><h1>{formData.name || "Your name"}</h1><p>{formData.jobTitle || "Your professional title"}</p></div>
      <div className="resume-document-accent" />
      {showContact && <div className="resume-contact">{contact}</div>}
    </header>
  );
}

function Summary({ text }) {
  return <ResumeSection title="About me" className="resume-about-section"><p className="resume-summary">{conciseResumeSummary(text)}</p></ResumeSection>;
}

function formatExperienceDate(value) {
  if (!value || value === "Present") return value;
  const match = value.match(/^(\d{4})-(\d{2})$/);
  if (!match) return value;
  return new Intl.DateTimeFormat("en", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}-01T00:00:00Z`));
}

function Experience({ items, jobs = [], timeline = false }) {
  const structuredJobs = jobs.filter((job) => job.role || job.company);
  if (!items.length && !structuredJobs.length) return null;
  return <ResumeSection title="Experience" className={timeline ? "resume-timeline-section" : ""}>
    {structuredJobs.length ? <><div className="resume-job-list">{structuredJobs.map((job, index) => {
      const start = formatExperienceDate(job.startDate);
      const end = formatExperienceDate(job.endDate);
      const dateRange = [start, end].filter(Boolean).join(" — ");
      return <article className="resume-job" key={`${job.company}-${job.role}-${index}`}>
        <div className="resume-job-heading"><div><h4>{job.role || job.company}</h4>{job.role && job.company && <p>{job.company}</p>}</div>{dateRange && <time>{dateRange}</time>}</div>
        {job.bullets?.length > 0 && <ul className={timeline ? "resume-timeline-list" : "resume-bullet-list"}>{job.bullets.flatMap((item) => cleanResumeLines(item)).map((item, bulletIndex) => <li key={`${item}-${bulletIndex}`}>{item}</li>)}</ul>}
      </article>;
    })}</div>{!structuredJobs.some((job) => job.bullets?.length) && items.length > 0 && <div className="resume-extra-highlights"><h4>Highlights</h4><ul className={timeline ? "resume-timeline-list" : "resume-bullet-list"}>{items.flatMap((item) => cleanResumeLines(item)).map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul></div>}</> : <ul className={timeline ? "resume-timeline-list" : "resume-bullet-list"}>{items.flatMap((item) => cleanResumeLines(item)).map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul>}
  </ResumeSection>;
}

function Skills({ skills, descriptions }) {
  if (!skills.length) return null;
  const compact = skills.length > 3;
  return <ResumeSection title="Skills"><div className={`resume-skill-list${compact ? " resume-skill-compact" : ""}`}>{skills.map((skill, index) => compact
    ? <span className="resume-skill-chip" key={`${skill}-${index}`}>{skill}</span>
    : <div className="resume-skill" key={`${skill}-${index}`}><strong>{skill}</strong>{descriptions[index] && <span>{cleanResumeText(descriptions[index])}</span>}</div>)}</div></ResumeSection>;
}

function Certifications({ items }) {
  if (!items.length) return null;
  return <ResumeSection title="Certifications"><ul className="resume-plain-list">{items.map((item) => <li key={item}>{item}</li>)}</ul></ResumeSection>;
}

function Education({ value, cgpa }) {
  return value ? <ResumeSection title="Education"><p className="resume-summary">{value}</p>{cgpa && <p className="resume-cgpa"><strong>CGPA:</strong> {cgpa}</p>}</ResumeSection> : null;
}

function Contact({ items }) {
  if (!items.length) return null;
  return <ResumeSection title="Contact"><ul className="resume-contact-list">{items.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul></ResumeSection>;
}

export default function ResumePreview({ formData = {}, generatedData = {}, template = "classic", previewId = "resume-preview" }) {
  const experience = generatedData.experienceText || [];
  const generatedExperience = generatedData.experienceEntries || [];
  const workExperience = (formData.workExperience || []).length
    ? formData.workExperience.map((entry, index) => ({ ...entry, bullets: generatedExperience[index]?.bullets || [] }))
    : generatedExperience;
  const skillsText = generatedData.skillsText || [];
  const skills = formData.skills || [];
  const certifications = formData.certifications || [];
  const contact = [formData.location, formData.email, formData.phone].filter(Boolean);
  if (formData.linkedin) {
    const linkedinUrl = /^https?:\/\//i.test(formData.linkedin) ? formData.linkedin : `https://${formData.linkedin}`;
    contact.push(<a href={linkedinUrl} target="_blank" rel="noreferrer noopener">LinkedIn</a>);
  }
  const contactMarkup = contact.map((item, index) => <span key={`contact-${index}`}>{item}</span>);
  const hasContent = Boolean(generatedData.summaryText);
  const documentClass = `resume-document template-${template}`;

  return (
    <article id={previewId} className={documentClass}>
      {!hasContent ? (
        <>
          <ResumeHeader formData={formData} contact={contactMarkup} showMonogram={!['classic', 'editorial'].includes(template)} allowPhoto={!['classic', 'editorial'].includes(template)} />
          <div className="resume-empty"><div className="resume-empty-icon">✦</div><h2>Your story, beautifully told.</h2><p>Fill in your details, then generate your resume. Your polished draft will appear here.</p><div className="resume-skeleton"><span /><span /><span /></div></div>
        </>
      ) : template === "green-sidebar" ? (
        <>
          <aside className="resume-color-sidebar"><ProfileAvatar formData={formData} className="resume-sidebar-monogram" /><Contact items={contact} /><Skills skills={skills} descriptions={skillsText} /><Education value={formData.education} cgpa={formData.cgpa} /><Certifications items={certifications} /></aside>
          <main className="resume-main-column"><ResumeHeader formData={formData} contact={[]} showContact={false} showMonogram={false} /><Summary text={generatedData.summaryText} /><Experience items={experience} jobs={workExperience} /></main>
        </>
      ) : template === "split" ? (
        <>
          <ResumeHeader formData={formData} contact={[]} showContact={false} showMonogram={false} />
          <div className="resume-split-columns"><aside className="resume-split-sidebar"><ProfileAvatar formData={formData} className="resume-split-avatar" /><Contact items={contact} /><Education value={formData.education} cgpa={formData.cgpa} /><Skills skills={skills} descriptions={skillsText} /><Certifications items={certifications} /></aside><main className="resume-main-column"><Summary text={generatedData.summaryText} /><Experience items={experience} jobs={workExperience} /></main></div>
        </>
      ) : template === "timeline" ? (
        <>
          <div className="resume-timeline-banner"><ResumeHeader formData={formData} contact={[]} showContact={false} /></div>
          <div className="resume-timeline-columns"><aside className="resume-timeline-sidebar"><Contact items={contact} /><Skills skills={skills} descriptions={skillsText} /><Certifications items={certifications} /></aside><main className="resume-main-column"><Summary text={generatedData.summaryText} /><Experience items={experience} jobs={workExperience} timeline /><Education value={formData.education} cgpa={formData.cgpa} /></main></div>
        </>
      ) : template === "simple-serif" ? (
        <>
          <ResumeHeader formData={formData} contact={contactMarkup} showMonogram />
          <div className="resume-document-body"><Summary text={generatedData.summaryText} /><Education value={formData.education} cgpa={formData.cgpa} /><Experience items={experience} jobs={workExperience} /><Skills skills={skills} descriptions={skillsText} /><Certifications items={certifications} /></div>
        </>
      ) : template === "compact" ? (
        <>
          <ResumeHeader formData={formData} contact={contactMarkup} showMonogram />
          <div className="resume-document-body"><Summary text={generatedData.summaryText} /><Experience items={experience} jobs={workExperience} /><div className="resume-compact-bottom"><Skills skills={skills} descriptions={skillsText} /><div><Education value={formData.education} cgpa={formData.cgpa} /><Certifications items={certifications} /></div></div></div>
        </>
      ) : (
        <>
          <ResumeHeader formData={formData} contact={contactMarkup} showMonogram={!['classic', 'editorial'].includes(template)} allowPhoto={!['classic', 'editorial'].includes(template)} />
          <div className="resume-document-body"><Summary text={generatedData.summaryText} /><Experience items={experience} jobs={workExperience} /><Skills skills={skills} descriptions={skillsText} /><Certifications items={certifications} /><Education value={formData.education} cgpa={formData.cgpa} /></div>
        </>
      )}
    </article>
  );
}
