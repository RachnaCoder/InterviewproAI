import React, { useState } from 'react';
import { Check, Zap, Star, Crown } from 'lucide-react';
import { cn } from '../lib/utils';

const plans = [
  {
    name: 'Free',
    price: '$0',
    description: 'Perfect for a quick practice session.',
    features: ['1 Mock Interview / month', 'Basic Feedback', 'Standard AI Voice', 'Email Support'],
    icon: Zap,
    color: 'text-zinc-400',
    buttonText: 'Current Plan',
  },
  {
    name: 'Pro',
    price: '$19',
    description: 'For serious job seekers.',
    features: ['Unlimited Mock Interviews', 'Detailed AI Feedback', 'Premium AI Voices', 'Priority Support', 'Transcript History'],
    icon: Star,
    color: 'text-emerald-500',
    buttonText: 'Upgrade to Pro',
    popular: true,
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    description: 'For teams and organizations.',
    features: ['Custom Interview Personas', 'Team Analytics', 'API Access', 'Dedicated Account Manager'],
    icon: Crown,
    color: 'text-blue-500',
    buttonText: 'Contact Sales',
  },
];

export const Pricing = () => {
  const [selectedPlan, setSelectedPlan] = useState('Free');

  return (
    <section id="pricing" className="py-24 relative px-4 md:px-0">
      <div className="text-center mb-16">
        <h2 className="text-3xl md:text-4xl font-bold tracking-tight mb-4">Simple, Transparent Pricing</h2>
        <p className="text-zinc-400 max-w-2xl mx-auto text-sm md:text-base">
          Choose the plan that's right for your career goals. No hidden fees.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
        {plans.map((plan) => {
          const isActive = selectedPlan === plan.name;
          return (
            <div
              key={plan.name}
              onClick={() => setSelectedPlan(plan.name)}
              className={cn(
                "relative p-8 rounded-3xl border transition-all duration-300 cursor-pointer",
                isActive 
                  ? "bg-zinc-900 border-emerald-500/50 shadow-[0_0_40px_rgba(16,185,129,0.1)] md:scale-105 z-10" 
                  : "bg-zinc-900/50 border-zinc-800 hover:border-zinc-700"
              )}
            >
              {plan.popular && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-emerald-500 text-black text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full">
                  Most Popular
                </div>
              )}

              <div className="flex items-center justify-between mb-8">
                <div className={cn("p-3 rounded-2xl bg-zinc-800", plan.color)}>
                  <plan.icon className="w-6 h-6" />
                </div>
                <div className="text-right">
                  <div className="text-3xl font-bold">{plan.price}</div>
                  {plan.price !== 'Custom' && <div className="text-xs text-zinc-500">/ month</div>}
                </div>
              </div>

              <h3 className="text-xl font-bold mb-2">{plan.name}</h3>
              <p className="text-sm text-zinc-500 mb-8">{plan.description}</p>

              <ul className="space-y-4 mb-8">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-center space-x-3 text-sm text-zinc-300">
                    <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <button
                className={cn(
                  "w-full py-3 rounded-xl font-bold transition-all",
                  isActive
                    ? "bg-emerald-500 text-black hover:bg-emerald-400"
                    : "bg-zinc-800 text-white hover:bg-zinc-700"
                )}
              >
                {isActive && plan.name === 'Free' ? 'Current Plan' : plan.buttonText}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
};
