// src/components/PageTransition.tsx
"use client";

import { motion, type Variants, type Transition } from "framer-motion";
import { type ReactNode } from "react";

const pageVariants: Variants = {
    initial: {
        opacity: 0,
        y: 10,
    },
    animate: {
        opacity: 1,
        y: 0,
    },
    exit: {
        opacity: 0,
        y: -10,
    },
};

const pageTransition: Transition = {
    type: "tween",
    ease: "easeOut",
    duration: 0.2,
};

interface PageTransitionProps {
    children: ReactNode;
    className?: string;
}

/**
 * Wraps page content with fade-in/slide animation.
 * Use this component at the top level of each page for smooth transitions.
 */
export function PageTransition({ children, className = "" }: PageTransitionProps) {
    return (
        <motion.div
            initial="initial"
            animate="animate"
            exit="exit"
            variants={pageVariants}
            transition={pageTransition}
            className={className}
        >
            {children}
        </motion.div>
    );
}

/**
 * Staggered container for lists - children animate in sequence
 */
const staggerContainerVariants: Variants = {
    hidden: { opacity: 0 },
    show: {
        opacity: 1,
        transition: {
            staggerChildren: 0.05,
            delayChildren: 0.1,
        },
    },
};

const staggerItemVariants: Variants = {
    hidden: { opacity: 0, y: 15 },
    show: {
        opacity: 1,
        y: 0,
        transition: {
            type: "spring",
            damping: 25,
            stiffness: 300,
        },
    },
};

interface StaggerContainerProps {
    children: ReactNode;
    className?: string;
}

export function StaggerContainer({ children, className = "" }: StaggerContainerProps) {
    return (
        <motion.div
            variants={staggerContainerVariants}
            initial="hidden"
            animate="show"
            className={className}
        >
            {children}
        </motion.div>
    );
}

interface StaggerItemProps {
    children: ReactNode;
    className?: string;
}

export function StaggerItem({ children, className = "" }: StaggerItemProps) {
    return (
        <motion.div variants={staggerItemVariants} className={className}>
            {children}
        </motion.div>
    );
}

/**
 * Fade-in animation for sections
 */
interface FadeInProps {
    children: ReactNode;
    delay?: number;
    className?: string;
}

export function FadeIn({ children, delay = 0, className = "" }: FadeInProps) {
    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3, delay }}
            className={className}
        >
            {children}
        </motion.div>
    );
}

/**
 * Slide-up animation for elements
 */
interface SlideUpProps {
    children: ReactNode;
    delay?: number;
    className?: string;
}

export function SlideUp({ children, delay = 0, className = "" }: SlideUpProps) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
                duration: 0.3,
                delay,
                type: "spring",
                damping: 25,
                stiffness: 300,
            }}
            className={className}
        >
            {children}
        </motion.div>
    );
}

/**
 * Scale animation for cards/buttons
 */
interface ScaleInProps {
    children: ReactNode;
    delay?: number;
    className?: string;
}

export function ScaleIn({ children, delay = 0, className = "" }: ScaleInProps) {
    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{
                duration: 0.2,
                delay,
                type: "spring",
                damping: 20,
                stiffness: 300,
            }}
            className={className}
        >
            {children}
        </motion.div>
    );
}
