import React from "react";
import { cleanResumeLines, cleanResumeText } from "../utils/resumeText";

function ResumeSection({ title, children, className = "" }) {
  return <section className={`resume-section ${className}`}><h3>{title}</h3>{children}</section>;
}

function ProfileAvatar({ formData, className = "resume-monogram", allowPhoto = true }) {
  const photo = allowPhoto && typeof formData.photo === "string" ? formData.photo : "";
  return <div className={`${className}${photo ? " has-photo" : ""}`} aria-label={photo ? `${formData.name || "Profile"} profile photo` : undefined}>
    {photo ? <img className="resume-avatar-image" src={photo} alt={`${formData.name || "Profile"}`} /> : (formData.name || "Y").trim().charAt(0).toUpperCase()}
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
  return <ResumeSection title="Profile"><p className="resume-summary">{cleanResumeText(text)}</p></ResumeSection>;
}

function Experience({ items, timeline = false }) {
  if (!items.length) return null;
  return <ResumeSection title="Experience" className={timeline ? "resume-timeline-section" : ""}>
    <ul className={timeline ? "resume-timeline-list" : "resume-bullet-list"}>{items.flatMap((item) => cleanResumeLines(item)).map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul>
  </ResumeSection>;
}

function Skills({ skills, descriptions }) {
  if (!skills.length) return null;
  return <ResumeSection title="Skills"><div className="resume-skill-list">{skills.map((skill, index) => <div className="resume-skill" key={skill}><strong>{skill}</strong>{descriptions[index] && <span>{cleanResumeText(descriptions[index])}</span>}</div>)}</div></ResumeSection>;
}

function Certifications({ items }) {
  if (!items.length) return null;
  return <ResumeSection title="Certifications"><ul className="resume-plain-list">{items.map((item) => <li key={item}>{item}</li>)}</ul></ResumeSection>;
}

function Education({ value }) {
  return value ? <ResumeSection title="Education"><p className="resume-summary">{value}</p></ResumeSection> : null;
}

function Contact({ items }) {
  if (!items.length) return null;
  return <ResumeSection title="Contact"><ul className="resume-contact-list">{items.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul></ResumeSection>;
}

export default function ResumePreview({ formData = {}, generatedData = {}, template = "classic", previewId = "resume-preview" }) {
  const experience = generatedData.experienceText || [];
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
          <aside className="resume-color-sidebar"><ProfileAvatar formData={formData} className="resume-sidebar-monogram" /><Contact items={contact} /><Skills skills={skills} descriptions={skillsText} /><Education value={formData.education} /><Certifications items={certifications} /></aside>
          <main className="resume-main-column"><ResumeHeader formData={formData} contact={[]} showContact={false} showMonogram={false} /><Summary text={generatedData.summaryText} /><Experience items={experience} /></main>
        </>
      ) : template === "split" ? (
        <>
          <ResumeHeader formData={formData} contact={[]} showContact={false} showMonogram={false} />
          <div className="resume-split-columns"><aside className="resume-split-sidebar"><ProfileAvatar formData={formData} className="resume-split-avatar" /><Contact items={contact} /><Education value={formData.education} /><Skills skills={skills} descriptions={skillsText} /><Certifications items={certifications} /></aside><main className="resume-main-column"><Summary text={generatedData.summaryText} /><Experience items={experience} /></main></div>
        </>
      ) : template === "timeline" ? (
        <>
          <div className="resume-timeline-banner"><ResumeHeader formData={formData} contact={[]} showContact={false} /></div>
          <div className="resume-timeline-columns"><aside className="resume-timeline-sidebar"><Contact items={contact} /><Skills skills={skills} descriptions={skillsText} /><Certifications items={certifications} /></aside><main className="resume-main-column"><Summary text={generatedData.summaryText} /><Experience items={experience} timeline /><Education value={formData.education} /></main></div>
        </>
      ) : template === "simple-serif" ? (
        <>
          <ResumeHeader formData={formData} contact={contactMarkup} showMonogram />
          <div className="resume-document-body"><Summary text={generatedData.summaryText} /><Education value={formData.education} /><Experience items={experience} /><Skills skills={skills} descriptions={skillsText} /><Certifications items={certifications} /></div>
        </>
      ) : template === "compact" ? (
        <>
          <ResumeHeader formData={formData} contact={contactMarkup} showMonogram />
          <div className="resume-document-body"><Summary text={generatedData.summaryText} /><Experience items={experience} /><div className="resume-compact-bottom"><Skills skills={skills} descriptions={skillsText} /><div><Education value={formData.education} /><Certifications items={certifications} /></div></div></div>
        </>
      ) : (
        <>
          <ResumeHeader formData={formData} contact={contactMarkup} showMonogram={!['classic', 'editorial'].includes(template)} allowPhoto={!['classic', 'editorial'].includes(template)} />
          <div className="resume-document-body"><Summary text={generatedData.summaryText} /><Experience items={experience} /><Skills skills={skills} descriptions={skillsText} /><Certifications items={certifications} /><Education value={formData.education} /></div>
        </>
      )}
    </article>
  );
}
