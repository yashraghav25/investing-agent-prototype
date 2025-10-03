import { motion } from 'framer-motion';

interface AnimatedLoaderProps {
  message?: string;
}

/**
 * AnimatedLoader component with smooth fade-in animation
 * Used during authentication state checks
 */
export default function AnimatedLoader({ message = "Loading..." }: AnimatedLoaderProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 via-white to-gray-100"
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
        className="flex flex-col items-center space-y-4"
      >
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-8 h-8 border-2 border-gray-300 border-t-gray-900 rounded-full"
        />
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.2 }}
          className="text-gray-500 text-sm"
        >
          {message}
        </motion.p>
      </motion.div>
    </motion.div>
  );
}
