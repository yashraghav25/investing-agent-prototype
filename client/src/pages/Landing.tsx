import { useNavigate } from 'react-router-dom';
import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';

// Replace Lucide icons with inline SVGs to match your project style
const SparklesIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
    <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z" />
  </svg>
);

const TrendingUpIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 015.814-5.519l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941" />
  </svg>
);

const ShieldIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.623 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
  </svg>
);

const ZapIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
  </svg>
);

const BarChart3Icon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
  </svg>
);

const BrainIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
    <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z" />
  </svg>
);

const ArrowRightIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
  </svg>
);

// Animation variants
const fadeInUp = {
  initial: { opacity: 0, y: 60 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.6, ease: "easeOut" }
};


const staggerContainer = {
  animate: {
    transition: {
      staggerChildren: 0.1
    }
  }
};

const floatingAnimation = {
  y: [-10, 10, -10],
  transition: {
    duration: 6,
    repeat: Infinity,
    ease: "easeInOut" as const
  }
};

const AnimatedBackground = () => (
  <div className="absolute inset-0 overflow-hidden bg-gradient-to-br from-gray-50 via-white to-gray-100">
    {/* Main ambient gradient blobs */}
    <motion.div
      className="absolute top-1/4 left-1/4 w-[700px] h-[700px] bg-gradient-to-r from-gray-300/30 via-gray-400/20 to-gray-500/30 rounded-full blur-[120px]"
      animate={{
        x: [0, 80, -80, 0],
        y: [0, -60, 60, 0],
        scale: [1, 1.2, 0.9, 1],
      }}
      transition={{
        duration: 50,
        repeat: Infinity,
        ease: "easeInOut",
      }}
    />

    <motion.div
      className="absolute bottom-1/3 right-1/4 w-[600px] h-[600px] bg-gradient-to-r from-gray-200/25 via-gray-300/15 to-gray-400/25 rounded-full blur-[100px]"
      animate={{
        x: [0, -100, 100, 0],
        y: [0, 60, -60, 0],
        scale: [1, 1.1, 0.8, 1],
      }}
      transition={{
        duration: 55,
        repeat: Infinity,
        ease: "easeInOut",
        delay: 5,
      }}
    />

    {/* Central soft glow */}
    <div className="absolute inset-0 flex items-center justify-center">
      <div className="w-[800px] h-[800px] bg-gradient-radial from-gray-300/25 via-gray-100/10 to-transparent rounded-full blur-[160px]" />
    </div>

    {/* Subtle motion glow layer */}
    <motion.div
      className="absolute inset-0 bg-gradient-to-t from-gray-200/5 via-transparent to-gray-300/10 opacity-70"
      animate={{
        opacity: [0.4, 0.6, 0.4],
      }}
      transition={{
        duration: 20,
        repeat: Infinity,
        ease: "easeInOut",
      }}
    />

    {/* Subtle grid overlay */}
    <div className="absolute inset-0 opacity-[0.03]">
      <div className="h-full w-full bg-[linear-gradient(rgba(0,0,0,0.1)_1px,transparent_1px),linear-gradient(90deg,rgba(0,0,0,0.1)_1px,transparent_1px)] bg-[size:60px_60px]" />
    </div>

    {/* Gentle floating shapes for parallax feel */}
    <motion.div
      className="absolute top-1/3 left-1/5 w-24 h-24 bg-gradient-to-br from-gray-400/30 to-gray-500/30 rounded-2xl blur-md"
      animate={{
        y: [0, -40, 0],
        rotate: [0, 360],
      }}
      transition={{
        duration: 35,
        repeat: Infinity,
        ease: "easeInOut",
      }}
    />

    <motion.div
      className="absolute bottom-1/4 right-1/5 w-16 h-16 bg-gradient-to-br from-gray-300/30 to-gray-400/30 rounded-full blur-md"
      animate={{
        y: [0, 30, -30, 0],
        x: [0, -30, 30, 0],
      }}
      transition={{
        duration: 40,
        repeat: Infinity,
        ease: "easeInOut",
        delay: 3,
      }}
    />

    {/* Subtle edge gradient for depth */}
    <div className="absolute top-0 left-0 w-full h-48 bg-gradient-to-b from-gray-300/20 to-transparent pointer-events-none" />
    <div className="absolute bottom-0 left-0 w-full h-48 bg-gradient-to-t from-gray-400/15 to-transparent pointer-events-none" />
  </div>
);



export default function Landing() {
  const navigate = useNavigate();
  const featuresRef = useRef(null);
  const testimonialsRef = useRef(null);
  const isFeaturesInView = useInView(featuresRef, { once: true, margin: "-100px" });
  const isTestimonialsInView = useInView(testimonialsRef, { once: true, margin: "-100px" });

  const handleGetStarted = () => {
    navigate('/auth');
  };

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* <AnimatedBackground /> */}
      
      <div className="relative z-10 max-w-7xl mx-auto px-6 py-12">
        {/* Hero Section */}
        <motion.section 
          className="text-center py-20 space-y-8"
          initial="initial"
          animate="animate"
          variants={staggerContainer}
        >
          <motion.div 
            className="inline-flex items-center gap-2 px-4 py-2 bg-white/80 backdrop-blur-sm border border-gray-200/50 rounded-full shadow-lg"
            variants={fadeInUp}
          >
            <motion.div 
              className="w-2 h-2 bg-green-500 rounded-full"
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
            />
            <span className="text-sm font-medium text-gray-700">AI-Powered Investment Intelligence</span>
          </motion.div>

          <motion.h1 
            className="text-6xl md:text-7xl lg:text-8xl font-bold text-gray-900 leading-tight"
            variants={fadeInUp}
          >
            The future of
            <br />
            <span className="bg-gradient-to-r from-gray-700 via-gray-800 to-gray-900 bg-clip-text text-transparent">
              intelligent investing
            </span>
          </motion.h1>

          <motion.p 
            className="text-xl md:text-2xl text-gray-600 max-w-4xl mx-auto leading-relaxed"
            variants={fadeInUp}
          >
            Macrowise is your personal AI-powered investing agent. Get access to real-time market analysis,
            expert insights, and personalized recommendations to grow your portfolio with confidence.
          </motion.p>

          <motion.div 
            className="flex flex-col sm:flex-row items-center justify-center gap-6 pt-8"
            variants={fadeInUp}
          >
            <motion.button
              onClick={handleGetStarted}
              className="group px-8 py-4 bg-gray-900 hover:bg-gray-800 text-white font-semibold rounded-xl transition-all duration-300 shadow-lg hover:shadow-2xl flex items-center gap-2 hover:cursor-pointer hover:scale-105"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              Get Started
              <motion.div
                animate={{ x: [0, 5, 0] }}
                transition={{ duration: 1.5, repeat: Infinity }}
              >
                <ArrowRightIcon />
              </motion.div>
            </motion.button>
            <motion.button
              onClick={() => {
                document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="px-8 py-4 bg-white/80 backdrop-blur-sm hover:bg-white text-gray-900 font-semibold rounded-xl transition-all duration-300 border-2 border-gray-200/50 hover:border-gray-300 hover:cursor-pointer hover:scale-105 shadow-lg hover:shadow-xl"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              Learn More
            </motion.button>
          </motion.div>

          <motion.div 
            className="pt-20"
            variants={fadeInUp}
          >
            <motion.div 
              className="relative w-full max-w-6xl mx-auto"
              animate={floatingAnimation}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-gray-400/30 to-gray-500/30 rounded-3xl blur-3xl" />
              <div className="relative bg-white/90 backdrop-blur-sm rounded-3xl shadow-2xl border border-gray-200/50 p-8 md:p-12">
                <div className="flex items-center gap-2 mb-8">
                  <div className="flex gap-2">
                    <div className="w-3 h-3 rounded-full bg-red-400" />
                    <div className="w-3 h-3 rounded-full bg-yellow-400" />
                    <div className="w-3 h-3 rounded-full bg-green-400" />
                  </div>
                  <div className="flex-1 text-center text-sm text-gray-500 font-medium">
                    Macrowise AI Assistant
                  </div>
                </div>
                <motion.div 
                  className="space-y-6"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 1, duration: 0.8 }}
                >
                  <motion.div 
                    className="flex justify-end"
                    initial={{ opacity: 0, x: 50 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 1.2, duration: 0.5 }}
                  >
                    <div className="max-w-[70%] px-6 py-4 bg-gray-900 text-white rounded-2xl shadow-lg">
                      Should I invest in tech stocks right now?
                    </div>
                  </motion.div>
                  <motion.div 
                    className="flex justify-start"
                    initial={{ opacity: 0, x: -50 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 1.8, duration: 0.5 }}
                  >
                    <div className="max-w-[80%] px-6 py-4 bg-gray-50/80 backdrop-blur-sm text-gray-900 rounded-2xl border border-gray-200/50 shadow-lg">
                      Based on current market analysis, tech stocks show strong fundamentals with Q3 earnings
                      beating expectations. However, consider diversifying with 60% tech allocation and monitor
                      interest rate decisions. Would you like a detailed breakdown?
                    </div>
                  </motion.div>
                </motion.div>
              </div>
            </motion.div>
          </motion.div>
        </motion.section>

        {/* Features Section */}
        <motion.section 
          ref={featuresRef}
          id="features" 
          className="py-20"
          initial="initial"
          animate={isFeaturesInView ? "animate" : "initial"}
          variants={staggerContainer}
        >
          <motion.div 
            className="text-center mb-20"
            variants={fadeInUp}
          >
            <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">
              Everything you need to invest smarter
            </h2>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto leading-relaxed">
              Powerful AI-driven tools designed to help you make informed investment decisions
            </p>
          </motion.div>

          <motion.div 
            className="grid md:grid-cols-2 lg:grid-cols-3 gap-8"
            variants={staggerContainer}
          >
            <motion.div 
              className="group bg-white/80 backdrop-blur-sm rounded-2xl p-8 border border-gray-200/50 shadow-lg hover:shadow-2xl transition-all duration-300 hover:scale-105"
              variants={fadeInUp}
              whileHover={{ y: -5 }}
            >
              <div className="w-14 h-14 bg-gradient-to-br from-gray-100 to-gray-200 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                <BrainIcon />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-4">AI-Powered Analysis</h3>
              <p className="text-gray-600 leading-relaxed">
                Advanced machine learning algorithms analyze market trends and provide actionable insights
                tailored to your investment goals.
              </p>
            </motion.div>

            <motion.div 
              className="group bg-white/80 backdrop-blur-sm rounded-2xl p-8 border border-gray-200/50 shadow-lg hover:shadow-2xl transition-all duration-300 hover:scale-105"
              variants={fadeInUp}
              whileHover={{ y: -5 }}
            >
              <div className="w-14 h-14 bg-gradient-to-br from-gray-100 to-gray-200 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                <TrendingUpIcon />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-4">Real-Time Market Data</h3>
              <p className="text-gray-600 leading-relaxed">
                Stay ahead with up-to-the-minute market information, news analysis, and price movements
                across all major exchanges.
              </p>
            </motion.div>

            <motion.div 
              className="group bg-white/80 backdrop-blur-sm rounded-2xl p-8 border border-gray-200/50 shadow-lg hover:shadow-2xl transition-all duration-300 hover:scale-105"
              variants={fadeInUp}
              whileHover={{ y: -5 }}
            >
              <div className="w-14 h-14 bg-gradient-to-br from-gray-100 to-gray-200 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                <ShieldIcon />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-4">Risk Management</h3>
              <p className="text-gray-600 leading-relaxed">
                Intelligent portfolio analysis helps you understand and manage risk exposure with
                personalized recommendations for diversification.
              </p>
            </motion.div>

            <motion.div 
              className="group bg-white/80 backdrop-blur-sm rounded-2xl p-8 border border-gray-200/50 shadow-lg hover:shadow-2xl transition-all duration-300 hover:scale-105"
              variants={fadeInUp}
              whileHover={{ y: -5 }}
            >
              <div className="w-14 h-14 bg-gradient-to-br from-gray-100 to-gray-200 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                <ZapIcon />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-4">Instant Answers</h3>
              <p className="text-gray-600 leading-relaxed">
                Get immediate responses to your investment questions with detailed explanations and
                relevant context from our AI assistant.
              </p>
            </motion.div>

            <motion.div 
              className="group bg-white/80 backdrop-blur-sm rounded-2xl p-8 border border-gray-200/50 shadow-lg hover:shadow-2xl transition-all duration-300 hover:scale-105"
              variants={fadeInUp}
              whileHover={{ y: -5 }}
            >
              <div className="w-14 h-14 bg-gradient-to-br from-gray-100 to-gray-200 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                <BarChart3Icon />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-4">Portfolio Insights</h3>
              <p className="text-gray-600 leading-relaxed">
                Comprehensive analysis of your holdings with actionable recommendations to optimize
                returns and minimize risk.
              </p>
            </motion.div>

            <motion.div 
              className="group bg-white/80 backdrop-blur-sm rounded-2xl p-8 border border-gray-200/50 shadow-lg hover:shadow-2xl transition-all duration-300 hover:scale-105"
              variants={fadeInUp}
              whileHover={{ y: -5 }}
            >
              <div className="w-14 h-14 bg-gradient-to-br from-gray-100 to-gray-200 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                <SparklesIcon />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-4">News Impact Analysis</h3>
              <p className="text-gray-600 leading-relaxed">
                Understand how breaking news affects your investments with AI-powered sentiment
                analysis and market impact predictions.
              </p>
            </motion.div>
          </motion.div>
        </motion.section>

        {/* Testimonials Section */}
        <motion.section 
          ref={testimonialsRef}
          className="py-20"
          initial="initial"
          animate={isTestimonialsInView ? "animate" : "initial"}
          variants={staggerContainer}
        >
          <motion.div 
            className="text-center mb-16"
            variants={fadeInUp}
          >
            <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">
              Trusted by smart investors
            </h2>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto leading-relaxed">
              See what our users say about their investment journey with Macrowise
            </p>
          </motion.div>

          <motion.div 
            className="grid md:grid-cols-3 gap-8"
            variants={staggerContainer}
          >
            <motion.div 
              className="bg-white/80 backdrop-blur-sm rounded-2xl p-8 border border-gray-200/50 shadow-lg"
              variants={fadeInUp}
            >
              <div className="flex items-center mb-4">
                <div className="w-12 h-12 bg-gradient-to-br from-gray-600 to-gray-800 rounded-full flex items-center justify-center text-white font-bold text-lg">
                  S
                </div>
                <div className="ml-4">
                  <h4 className="font-semibold text-gray-900">Sarah Chen</h4>
                  <p className="text-sm text-gray-600">Portfolio Manager</p>
                </div>
              </div>
              <p className="text-gray-700 leading-relaxed">
                "Macrowise has revolutionized how I analyze market trends. The AI insights are incredibly accurate and have helped me increase my portfolio returns by 23% this year."
              </p>
            </motion.div>

            <motion.div 
              className="bg-white/80 backdrop-blur-sm rounded-2xl p-8 border border-gray-200/50 shadow-lg"
              variants={fadeInUp}
            >
              <div className="flex items-center mb-4">
                <div className="w-12 h-12 bg-gradient-to-br from-gray-600 to-gray-800 rounded-full flex items-center justify-center text-white font-bold text-lg">
                  M
                </div>
                <div className="ml-4">
                  <h4 className="font-semibold text-gray-900">Michael Rodriguez</h4>
                  <p className="text-sm text-gray-600">Retail Investor</p>
                </div>
              </div>
              <p className="text-gray-700 leading-relaxed">
                "The risk management features are outstanding. I finally understand my portfolio exposure and can make informed decisions with confidence. Game changer!"
              </p>
            </motion.div>

            <motion.div 
              className="bg-white/80 backdrop-blur-sm rounded-2xl p-8 border border-gray-200/50 shadow-lg"
              variants={fadeInUp}
            >
              <div className="flex items-center mb-4">
                <div className="w-12 h-12 bg-gradient-to-br from-gray-600 to-gray-800 rounded-full flex items-center justify-center text-white font-bold text-lg">
                  A
                </div>
                <div className="ml-4">
                  <h4 className="font-semibold text-gray-900">Alex Thompson</h4>
                  <p className="text-sm text-gray-600">Financial Advisor</p>
                </div>
              </div>
              <p className="text-gray-700 leading-relaxed">
                "I recommend Macrowise to all my clients. The real-time analysis and personalized recommendations help them stay ahead of market movements."
              </p>
            </motion.div>
          </motion.div>
        </motion.section>

        {/* CTA Section */}
        <motion.section 
          className="py-20"
          initial={{ opacity: 0, y: 50 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          viewport={{ once: true, margin: "-100px" }}
        >
          <div className="relative bg-gradient-to-br from-gray-800 via-gray-900 to-gray-900 rounded-3xl p-12 md:p-16 text-center shadow-2xl overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-r from-gray-600/20 to-gray-700/20" />
            <div className="relative z-10">
              <motion.h2 
                className="text-4xl md:text-5xl font-bold text-white mb-6"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.2 }}
              >
                Ready to transform your investment strategy?
              </motion.h2>
              <motion.p 
                className="text-xl text-gray-300 mb-10 max-w-3xl mx-auto leading-relaxed"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.4 }}
              >
                Join thousands of investors who trust Macrowise to make smarter, data-driven decisions.
              </motion.p>
              <motion.button
                onClick={handleGetStarted}
                className="px-10 py-5 bg-white hover:bg-gray-100 text-gray-900 font-semibold rounded-xl transition-all duration-300 shadow-lg hover:shadow-2xl inline-flex items-center gap-2 hover:scale-105"
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                transition={{ duration: 0.6, delay: 0.6 }}
              >
                Start Investing Smarter
                <motion.div
                  animate={{ x: [0, 5, 0] }}
                  transition={{ duration: 1.5, repeat: Infinity }}
                >
                  <ArrowRightIcon />
                </motion.div>
              </motion.button>
            </div>
          </div>
        </motion.section>

        {/* Footer */}
        <motion.footer 
          className="py-16 border-t border-gray-200/50 mt-20 bg-white/50 backdrop-blur-sm"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          viewport={{ once: true }}
        >
          <div className="max-w-6xl mx-auto px-6">
            <div className="grid md:grid-cols-4 gap-8 mb-12">
              <div className="md:col-span-2">
                <div className="flex items-center gap-2 mb-4">
                  <SparklesIcon />
                  <span className="text-2xl font-bold text-gray-900">Macrowise</span>
                </div>
                <p className="text-gray-600 max-w-md leading-relaxed">
                  Your AI-powered investing assistant helping you make smarter, data-driven investment decisions.
                </p>
              </div>
              
              <div>
                <h4 className="font-semibold text-gray-900 mb-4">Product</h4>
                <ul className="space-y-2 text-gray-600">
                  <li><a href="#" className="hover:text-gray-900 transition-colors">Features</a></li>
                  <li><a href="#" className="hover:text-gray-900 transition-colors">Pricing</a></li>
                  <li><a href="#" className="hover:text-gray-900 transition-colors">API</a></li>
                </ul>
              </div>
              
              <div>
                <h4 className="font-semibold text-gray-900 mb-4">Company</h4>
                <ul className="space-y-2 text-gray-600">
                  <li><a href="#" className="hover:text-gray-900 transition-colors">About</a></li>
                  <li><a href="#" className="hover:text-gray-900 transition-colors">Blog</a></li>
                  <li><a href="#" className="hover:text-gray-900 transition-colors">Contact</a></li>
                </ul>
              </div>
            </div>
            
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 pt-8 border-t border-gray-200/50">
              <p className="text-sm text-gray-600">
                &copy; 2025 Macrowise. AI-powered investment intelligence.
              </p>
              <div className="flex gap-6 text-sm text-gray-600">
                <a href="#" className="hover:text-gray-900 transition-colors">Privacy Policy</a>
                <a href="#" className="hover:text-gray-900 transition-colors">Terms of Service</a>
                <a href="#" className="hover:text-gray-900 transition-colors">Cookie Policy</a>
              </div>
            </div>
          </div>
        </motion.footer>
      </div>
    </div>
  );
}
