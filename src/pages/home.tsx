import { useState, useEffect } from "react";
import { Plus, ArrowLeft, Wallet, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useMutation } from "convex/react";
import { api } from "@convex/api";
import { useNavigate } from "react-router";
import { motion, AnimatePresence } from "framer-motion";

// Types
interface RecentGroup {
  id: string;
  name: string;
}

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

const getRandomColor = () => PASTEL_COLORS[Math.floor(Math.random() * PASTEL_COLORS.length)];

export function HomePage() {
  const [view, setView] = useState<"home" | "create">("home");
  const [recentGroups, setRecentGroups] = useState<RecentGroup[]>([]);
  const navigate = useNavigate();
  const createGroup = useMutation(api.groups.create);

  // Form states for Create Group
  const [newGroupName, setNewGroupName] = useState("");
  const [newMemberName, setNewMemberName] = useState("");
  const [tempMembers, setTempMembers] = useState<{ name: string; color: string }[]>([]);

  useEffect(() => {
    const saved = localStorage.getItem("splitbro_recent_groups");
    if (saved) {
      try {
        setRecentGroups(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse recent groups", e);
      }
    }
  }, []);

  const saveRecentGroup = (id: string, name: string) => {
    const updated = [{ id, name }, ...recentGroups.filter(g => g.id !== id)].slice(0, 10);
    setRecentGroups(updated);
    localStorage.setItem("splitbro_recent_groups", JSON.stringify(updated));
  };

  // Actions
  const handleCreateGroup = async () => {
    if (!newGroupName.trim()) {
      toast.error("Please enter a group name");
      return;
    }
    if (tempMembers.length < 2) {
      toast.error("Add at least 2 members");
      return;
    }

    try {
      const groupId = await createGroup({
        name: newGroupName,
        members: tempMembers.map(m => m.name),
      });

      saveRecentGroup(groupId, newGroupName);
      toast.success("Group created! 🚀");
      navigate(`/${groupId}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create group");
    }
  };

  const addTempMember = () => {
    if (!newMemberName.trim()) return;
    setTempMembers([...tempMembers, { name: newMemberName.trim(), color: getRandomColor() }]);
    setNewMemberName("");
  };

  const removeTempMember = (index: number) => {
    setTempMembers(tempMembers.filter((_, i) => i !== index));
  };

  // Views
  const renderHome = () => (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="flex flex-col gap-6 p-4"
    >
      <header className="flex flex-col gap-1 py-4">
        <h1 className="text-4xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-green-600 to-teal-600 flex items-center gap-2">
          SplitBro <span className="text-3xl">🤝</span>
        </h1>
        <p className="text-muted-foreground font-medium italic">Split bills, not friendships</p>
      </header>

      <Button 
        size="lg" 
        className="w-full h-16 text-lg font-bold rounded-2xl bg-gradient-to-r from-green-500 to-teal-500 hover:from-green-600 hover:to-teal-600 shadow-lg shadow-teal-500/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
        onClick={() => setView("create")}
      >
        <Plus className="mr-2 h-6 w-6" /> Create New Group
      </Button>

      <div className="flex flex-col gap-4">
        <h2 className="text-xl font-bold flex items-center gap-2 px-1">
          <Wallet className="h-5 w-5 text-teal-600" /> Recent Groups
        </h2>
        
        <AnimatePresence mode="popLayout">
          {recentGroups.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="py-12 text-center text-muted-foreground border-2 border-dashed rounded-3xl"
            >
              No recent groups yet. Create one!
            </motion.div>
          ) : (
            recentGroups.map((group, index) => (
              <motion.div
                key={group.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <Card 
                  className="group overflow-hidden border-none shadow-md hover:shadow-xl transition-all duration-300 cursor-pointer active:scale-[0.98] bg-white"
                  onClick={() => navigate(`/${group.id}`)}
                >
                  <CardHeader className="p-4 flex flex-row items-center justify-between space-y-0">
                    <div className="flex flex-col gap-1">
                      <CardTitle className="text-lg font-bold">{group.name}</CardTitle>
                      <CardDescription>
                        Tap to view details
                      </CardDescription>
                    </div>
                    <div className="h-10 w-10 bg-teal-50 text-teal-600 rounded-full flex items-center justify-center font-black">
                      {group.name.substring(0, 1).toUpperCase()}
                    </div>
                  </CardHeader>
                </Card>
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );

  const renderCreateGroup = () => (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="flex flex-col gap-6 p-4"
    >
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => setView("home")} className="rounded-full">
          <ArrowLeft className="h-6 w-6" />
        </Button>
        <h1 className="text-2xl font-bold">New Group</h1>
      </div>

      <Card className="border-none shadow-lg bg-white">
        <CardContent className="p-6 space-y-6">
          <div className="space-y-2">
            <Label htmlFor="groupName" className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Group Name</Label>
            <Input 
              id="groupName" 
              placeholder="e.g. Goa Trip 🌴, Weekend Party" 
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              className="h-12 text-lg rounded-xl focus:ring-teal-500"
            />
          </div>

          <div className="space-y-4">
            <Label className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Add Members</Label>
            <div className="flex gap-2">
              <Input 
                placeholder="Enter name" 
                value={newMemberName}
                onChange={(e) => setNewMemberName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addTempMember()}
                className="h-11 rounded-xl focus:ring-teal-500"
              />
              <Button onClick={addTempMember} className="bg-teal-600 hover:bg-teal-700 h-11 px-6 rounded-xl font-bold">
                Add
              </Button>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <AnimatePresence>
                {tempMembers.map((m, index) => (
                  <motion.div
                    key={`${m.name}-${index}`}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                  >
                    <Badge className={cn("pl-1 pr-2 py-1 h-9 flex items-center gap-1 rounded-full text-sm font-medium border", m.color)}>
                      <Avatar className="h-7 w-7 border-none">
                        <AvatarFallback className="bg-white/50 text-[10px] font-black">{m.name.substring(0, 2).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      {m.name}
                      <button 
                        onClick={() => removeTempMember(index)}
                        className="ml-1 hover:text-red-600 transition-colors"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </Badge>
                  </motion.div>
                ))}
              </AnimatePresence>
              {tempMembers.length === 0 && (
                <p className="text-sm text-muted-foreground italic py-2">Add your friends to get started...</p>
              )}
            </div>
          </div>
        </CardContent>
        <CardFooter className="p-6 pt-0">
          <Button 
            className="w-full h-14 text-lg font-bold rounded-2xl bg-gradient-to-r from-green-500 to-teal-500 shadow-lg transition-all hover:scale-[1.02] active:scale-[0.98]"
            onClick={handleCreateGroup}
          >
            Create Group 🎉
          </Button>
        </CardFooter>
      </Card>
    </motion.div>
  );

  return (
    <main className="min-h-screen bg-slate-50 font-sans text-slate-900 selection:bg-teal-100">
      <div className="max-w-md mx-auto bg-white min-h-screen shadow-2xl shadow-slate-200 overflow-x-hidden">
        <AnimatePresence mode="wait">
          {view === "home" ? renderHome() : renderCreateGroup()}
        </AnimatePresence>
      </div>
    </main>
  );
}
