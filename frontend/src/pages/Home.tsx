import { CtaSection, PhotoCredits } from '../components/home/CtaAndCredits'
import { EmotionsCovered } from '../components/home/EmotionsCovered'
import { Hero } from '../components/home/Hero'
import { HowItWorks } from '../components/home/HowItWorks'
import { ProblemSection } from '../components/home/ProblemSection'
import { ResultsStrip } from '../components/home/ResultsStrip'
import { SdgSection } from '../components/home/SdgSection'
import { UseCases } from '../components/home/UseCases'

export default function Home() {
  return (
    <>
      <Hero />
      <ResultsStrip />
      <ProblemSection />
      <HowItWorks />
      <EmotionsCovered />
      <UseCases />
      <SdgSection />
      <CtaSection />
      <PhotoCredits />
    </>
  )
}
