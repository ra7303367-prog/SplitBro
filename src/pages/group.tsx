import { useState, useMemo, useEffect } from "react";
import { useParams, useNavigate } from "react-router";
import { Plus, ArrowLeft, MoreVertical, Receipt, CheckCircle2, Coins, Share2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useQuery, useMutation } from "convex/react";
import { api } from "@convex/api";
import { Id } from "@convex/dataModel";
import { motion, AnimatePresence } from "framer-motion";

// Helper for pastel colors
const PASTEL_COLORS = [
  "bg-blue-100 text-blue-700 border-blue-200",
  "bg-purple-100 text-purple-700 border-purple-200",
  "bg-pink-100 text-pink-700 border-pink-200",
  "bg-orange-100 text-orange-700 border-orange-200",
  "bg-teal-100 text-teal-700 border-teal-200",
  "bg-green-100 text-green-700 border-green-200",
  "bg-indigo-100 text-indigo-700 border-indigo-200",
];

const getColorForIndex = (index: number) => PASTEL_COLORS[index % PASTEL_COLORS.length];

// Settlement Logic
const calculateSettlements = (members: any[], expenses: any[]) => {
  const balances: Record<string, number> = {};
  members.forEach((m) => (balances[m._id] = 0));

  expenses.forEach((expense) => {
    const { amount, paidById, splitBetweenIds } = expense;
    const share = amount / splitBetweenIds.length;

    // The person who paid gets the full amount back
    balances[paidById] += amount;

    // Everyone who shared owes their share
    splitBetweenIds.forEach((memberId: string) => {
      if (balances[memberId] !== undefined) {
        balances[memberId] -= share;
      }
    });
  });

  const debtors = Object.entries(balances)
    .filter(([_, balance]) => balance < -0.01)
    .map(([id, balance]) => ({ id, balance: Math.abs(balance) }))
    .sort((a, b) => b.balance - a.balance);

  const creditors = Object.entries(balances)
    .filter(([_, balance]) => balance > 0.01)
    .map(([id, balance]) => ({ id, balance }))
    .sort((a, b) => b.balance - a.balance);

  const transactions: { from: string; to: string; amount: number }[] = [];

  let i = 0,
    j = 0;
  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const amount = Math.min(debtor.balance, creditor.balance);

    transactions.push({
      from: debtor.id,
      to: creditor.id,
      amount: Math.round(amount * 100) / 100,
    });

    debtor.balance -= amount;
    creditor.balance -= amount;

    if (debtor.balance < 0.01) i++;
    if (creditor.balance < 0.01) j++;
  }

  return { transactions, balances };
};

export default function GroupPage() {
  const { groupId } = useParams();
  const navigate = useNavigate();
  
  const group = useQuery(api.groups.get, { id: groupId as Id<"groups"> });
  const members = useQuery(api.groups.getMembers, { groupId: groupId as Id<"groups"> });
  const expenses = useQuery(api.groups.getExpenses, { groupId: groupId as Id<"groups"> });
  
  const addExpense = useMutation(api.groups.addExpense);
  const addMember = useMutation(api.groups.addMember);

  // Form states for Add Expense
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseDesc, setExpenseDesc] = useState("");
  const [paidBy, setPaidBy] = useState<string>("");
  const [splitBetween, setSplitBetween] = useState<string[]>([]);
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);

  // Form states for Add Member
  const [newMemberName, setNewMemberName] = useState("");
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);

  useEffect(() => {
    if (group && groupId) {
      const saved = localStorage.getItem("splitbro_recent_groups");
      let recentGroups = [];
      if (saved) {
        try {
          recentGroups = JSON.parse(saved);
        } catch (e) {
          console.error("Failed to parse recent groups", e);
        }
      }
      const updated = [{ id: groupId, name: group.name }, ...recentGroups.filter((g: any) => g.id !== groupId)].slice(0, 10);
      localStorage.setItem("splitbro_recent_groups", JSON.stringify(updated));
    }
  }, [group, groupId]);

  const settlements = useMemo(() => {
    if (!members || !expenses) return { transactions: [], balances: {} };
    return calculateSettlements(members, expenses);
  }, [members, expenses]);


  const handleAddExpense = async () => {
    if (!expenseAmount || !expenseDesc || !paidBy || splitBetween.length === 0) {
      toast.error("Please fill all fields");
      return;
    }

    const amount = parseFloat(expenseAmount);
    if (isNaN(amount) || amount <= 0) {
      toast.error("Enter a valid amount");
      return;
    }

    try {
      await addExpense({
        groupId: groupId as Id<"groups">,
        amount,
        description: expenseDesc,
        paidById: paidBy as Id<"members">,
        splitBetweenIds: splitBetween as Id<"members">[],
      });

      setExpenseAmount("");
      setExpenseDesc("");
      setPaidBy("");
      setSplitBetween([]);
      setIsAddExpenseOpen(false);
      toast.success("Expense added! 💰");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to add expense");
    }
  };

  const handleAddMember = async () => {
    if (!newMemberName.trim()) {
      toast.error("Please enter a name");
      return;
    }

    try {
      await addMember({
        groupId: groupId as Id<"groups">,
        name: newMemberName.trim(),
      });
      setNewMemberName("");
      setIsAddMemberOpen(false);
      toast.success("Member added! 👋");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to add member");
    }
  };

  const copyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    toast.success("Link copied to clipboard! 🔗");
  };

  if (!group || !members || !expenses) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <div className="animate-pulse flex flex-col items-center gap-4">
          <div className="h-12 w-12 bg-teal-200 rounded-full"></div>
          <p className="text-teal-600 font-bold">Loading SplitBro...</p>
        </div>
      </div>
    );
  }

  const totalSpent = expenses.reduce((acc, curr) => acc + curr.amount, 0);

  return (
    <main className="min-h-screen bg-slate-50 font-sans text-slate-900 selection:bg-teal-100">
      <div className="max-w-md mx-auto bg-white min-h-screen shadow-2xl shadow-slate-200 overflow-x-hidden flex flex-col">
        <div className="sticky top-0 z-10 bg-white/80 backdrop-blur-md border-b">
          <div className="flex items-center justify-between p-4">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={() => navigate("/")} className="rounded-full">
                <ArrowLeft className="h-6 w-6" />
              </Button>
              <div>
                <h1 className="text-xl font-black">{group.name}</h1>
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-tighter">
                  {members.length} members • ₹{totalSpent.toLocaleString()}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" className="rounded-full text-teal-600" onClick={copyLink}>
                <Share2 className="h-5 w-5" />
              </Button>
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="ghost" size="icon" className="rounded-full">
                    <MoreVertical className="h-5 w-5" />
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Group Settings</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <Button variant="outline" className="w-full justify-start" onClick={copyLink}>
                      <Share2 className="mr-2 h-4 w-4" /> Share Group Link
                    </Button>
                    <Button variant="outline" className="w-full justify-start" onClick={() => setIsAddMemberOpen(true)}>
                      <UserPlus className="mr-2 h-4 w-4" /> Add Member
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>

          <div className="px-4 pb-4 overflow-x-auto">
            <div className="flex gap-3">
              <AnimatePresence mode="popLayout">
                {members.map((m, index) => {
                  const balance = settlements.balances[m._id] || 0;
                  return (
                    <motion.div 
                      key={m._id} 
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex flex-col items-center gap-1 min-w-[70px]"
                    >
                      <Avatar className={cn("h-12 w-12 border-2 border-white shadow-sm", getColorForIndex(index))}>
                        <AvatarFallback className="font-bold">{m.name.substring(0, 2).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <span className="text-[10px] font-bold truncate w-full text-center">{m.name}</span>
                      <span className={cn("text-[9px] font-black px-1.5 py-0.5 rounded-full", 
                        balance >= 0 ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                      )}>
                        {balance >= 0 ? "+" : ""}₹{Math.abs(Math.round(balance))}
                      </span>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
              <Button 
                variant="outline" 
                className="h-12 w-12 rounded-full border-dashed border-2 flex-shrink-0"
                onClick={() => setIsAddMemberOpen(true)}
              >
                <Plus className="h-5 w-5 text-muted-foreground" />
              </Button>
            </div>
          </div>
        </div>

        <ScrollArea className="flex-1 p-4 pb-32">
          <div className="space-y-4">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-lg font-black flex items-center gap-2">
                <Receipt className="h-5 w-5 text-teal-600" /> Expenses
              </h2>
              <Badge variant="outline" className="bg-white font-bold border-teal-100 text-teal-700">
                {expenses.length} total
              </Badge>
            </div>

            <AnimatePresence mode="popLayout">
              {expenses.length === 0 ? (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="py-12 flex flex-col items-center justify-center text-center gap-4 bg-white rounded-3xl border-2 border-dashed border-slate-200"
                >
                  <div className="h-16 w-16 bg-slate-50 rounded-full flex items-center justify-center">
                    <Coins className="h-8 w-8 text-slate-300" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-400">No expenses yet</p>
                    <p className="text-sm text-slate-300">Tap the button below to add one!</p>
                  </div>
                </motion.div>
              ) : (
                expenses.map((expense, index) => {
                  const payer = members.find(m => m._id === expense.paidById);
                  const payerIndex = members.findIndex(m => m._id === expense.paidById);
                  return (
                    <motion.div
                      key={expense._id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                    >
                      <Card className="border-none shadow-sm hover:shadow-md transition-shadow rounded-2xl overflow-hidden bg-white">
                        <CardContent className="p-4 flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <div className={cn("h-12 w-12 rounded-2xl flex items-center justify-center font-bold text-lg", getColorForIndex(payerIndex))}>
                              {expense.description.substring(0, 1).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-bold leading-none">{expense.description}</p>
                              <p className="text-xs text-muted-foreground mt-1">
                                Paid by <span className="font-bold text-teal-600">{payer?.name}</span>
                              </p>
                              <p className="text-[10px] text-muted-foreground/60 uppercase font-black tracking-widest mt-0.5">
                                {new Date(expense._creationTime).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-lg font-black">₹{expense.amount.toLocaleString()}</p>
                            <p className="text-[10px] text-muted-foreground font-bold">
                              Split with {expense.splitBetweenIds.length} people
                            </p>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  );
                })
              )}
            </AnimatePresence>

            <Separator className="my-8" />

            <div className="space-y-4">
              <h2 className="text-lg font-black flex items-center gap-2 px-1">
                <CheckCircle2 className="h-5 w-5 text-green-600" /> Settlement
              </h2>
              
              <AnimatePresence mode="popLayout">
                {settlements.transactions.length === 0 ? (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                  >
                    <Card className="bg-green-50 border-none rounded-2xl">
                      <CardContent className="p-6 text-center">
                        <p className="text-green-700 font-bold">Everyone is all settled up! 🎉</p>
                      </CardContent>
                    </Card>
                  </motion.div>
                ) : (
                  <div className="space-y-3">
                    {settlements.transactions.map((t, idx) => {
                      const from = members.find(m => m._id === t.from);
                      const to = members.find(m => m._id === t.to);
                      const fromIndex = members.findIndex(m => m._id === t.from);
                      const toIndex = members.findIndex(m => m._id === t.to);
                      
                      return (
                        <motion.div
                          key={`${t.from}-${t.to}-${idx}`}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.1 }}
                        >
                          <Card className="border-none shadow-sm rounded-2xl bg-white overflow-hidden group">
                            <CardContent className="p-4 flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div className="flex -space-x-2">
                                  <Avatar className={cn("h-8 w-8 border-2 border-white", getColorForIndex(fromIndex))}>
                                    <AvatarFallback className="text-[10px]">{from?.name.substring(0, 2)}</AvatarFallback>
                                  </Avatar>
                                  <Avatar className={cn("h-8 w-8 border-2 border-white", getColorForIndex(toIndex))}>
                                    <AvatarFallback className="text-[10px]">{to?.name.substring(0, 2)}</AvatarFallback>
                                  </Avatar>
                                </div>
                                <p className="text-sm">
                                  <span className="font-bold">{from?.name}</span>
                                  <span className="text-muted-foreground mx-1">pays</span>
                                  <span className="font-bold text-teal-600">{to?.name}</span>
                                </p>
                              </div>
                              <div className="flex items-center gap-3">
                                <span className="text-lg font-black">₹{t.amount.toLocaleString()}</span>
                                <Button 
                                  size="sm" 
                                  className="h-8 rounded-full bg-teal-50 text-teal-700 hover:bg-teal-100 border-none shadow-none text-[10px] font-black uppercase tracking-wider"
                                  onClick={() => {
                                    const upiUrl = `upi://pay?pa=someone@upi&pn=${to?.name}&am=${t.amount}&cu=INR`;
                                    window.open(upiUrl, '_blank');
                                    toast.info("Opening UPI app...");
                                  }}
                                >
                                  Pay UPI
                                </Button>
                              </div>
                            </CardContent>
                          </Card>
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </ScrollArea>

        <div className="fixed bottom-6 left-0 right-0 px-4 flex justify-center pointer-events-none">
          <div className="flex gap-2 pointer-events-auto">
            <Dialog open={isAddExpenseOpen} onOpenChange={(open) => {
              setIsAddExpenseOpen(open);
              if (open && members.length > 0) {
                setSplitBetween(members.map(m => m._id));
                setPaidBy(members[0]?._id || "");
              }
            }}>
              <DialogTrigger asChild>
                <Button 
                  size="lg" 
                  className="h-14 px-8 rounded-2xl bg-black text-white shadow-2xl hover:scale-105 transition-transform active:scale-95 font-bold"
                >
                  <Plus className="mr-2 h-6 w-6" /> Add Expense
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[425px] rounded-3xl">
                <DialogHeader>
                  <DialogTitle className="text-2xl font-black">Add Expense</DialogTitle>
                </DialogHeader>
                <div className="space-y-6 py-4">
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-3xl font-black text-muted-foreground/30">₹</span>
                    <Input 
                      type="number"
                      placeholder="0" 
                      value={expenseAmount}
                      onChange={(e) => setExpenseAmount(e.target.value)}
                      className="h-20 pl-12 text-4xl font-black rounded-2xl border-none bg-slate-50 focus-visible:ring-teal-500"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Description</Label>
                    <Input 
                      placeholder="What was this for?" 
                      value={expenseDesc}
                      onChange={(e) => setExpenseDesc(e.target.value)}
                      className="h-12 rounded-xl"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Who Paid?</Label>
                      <Select value={paidBy} onValueChange={setPaidBy}>
                        <SelectTrigger className="h-12 rounded-xl">
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                        <SelectContent>
                          {members.map(m => (
                            <SelectItem key={m._id} value={m._id}>{m.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Split Mode</Label>
                      <Button 
                        variant="outline" 
                        className="w-full h-12 rounded-xl justify-between font-medium"
                        onClick={() => {
                          if (splitBetween.length === members.length) {
                            setSplitBetween([]);
                          } else {
                            setSplitBetween(members.map(m => m._id));
                          }
                        }}
                      >
                        Everyone <Badge variant="secondary" className="ml-2">
                          {splitBetween.length === members.length ? "Selected" : "Select all"}
                        </Badge>
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Split Between</Label>
                    <div className="grid grid-cols-2 gap-2">
                      {members.map((m) => (
                        <div 
                          key={m._id} 
                          className={cn(
                            "flex items-center gap-2 p-2 rounded-xl border transition-colors cursor-pointer",
                            splitBetween.includes(m._id) ? "bg-teal-50 border-teal-200" : "bg-white border-slate-100"
                          )}
                          onClick={() => {
                            const isSelected = splitBetween.includes(m._id);
                            if (isSelected) {
                              setSplitBetween(splitBetween.filter(id => id !== m._id));
                            } else {
                              setSplitBetween([...splitBetween, m._id]);
                            }
                          }}
                        >
                          <Checkbox 
                            checked={splitBetween.includes(m._id)}
                            onCheckedChange={() => {}}
                            className="rounded-md pointer-events-none"
                          />
                          <span className="text-sm font-bold">{m.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button 
                    className="w-full h-14 text-lg font-bold rounded-2xl bg-gradient-to-r from-green-500 to-teal-500"
                    onClick={handleAddExpense}
                  >
                    Add Expense 💰
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        <Dialog open={isAddMemberOpen} onOpenChange={setIsAddMemberOpen}>
          <DialogContent className="rounded-3xl sm:max-w-[400px]">
            <DialogHeader>
              <DialogTitle className="text-2xl font-black">Add Member</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Name</Label>
                <Input 
                  placeholder="e.g. Rahul, Priya" 
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddMember()}
                  className="h-12 rounded-xl"
                />
              </div>
            </div>
            <DialogFooter>
              <Button 
                className="w-full h-14 text-lg font-bold rounded-2xl bg-teal-600"
                onClick={handleAddMember}
              >
                Add to Group 👋
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </main>
  );
}
